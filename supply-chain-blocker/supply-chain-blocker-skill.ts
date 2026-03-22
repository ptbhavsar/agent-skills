/**
 * Supply Chain Blocker Skill
 * Generic implementation for blocking malicious packages across any registry
 */

import {
  IncidentSpec,
  IncidentArtifact,
  VersionSpecifier,
  Ecosystem,
  ExactVersionSpecifier,
  RangeVersionSpecifier,
  HashVersionSpecifier,
  TagVersionSpecifier,
} from "./incident-schema";

import {
  RegistryClient,
  RegistryPackage,
  RegistryDenyPolicy,
} from "./registry-client";

/**
 * Mapping from upstream artifact identifiers to registry location
 */
export interface ArtifactMapping {
  /** Upstream namespace (e.g., "aquasecurity", "@types") */
  upstreamNamespace?: string;

  /** Upstream name (e.g., "trivy", "lodash") */
  upstreamName: string;

  /** Ecosystem to match */
  ecosystem?: Ecosystem;

  /** Target registry organization/tenant */
  organisation?: string;

  /** Target repository within the organization */
  repository?: string;

  /** Package name in the registry (if different from upstreamName) */
  packageName?: string;

  /** Transform function for version strings */
  versionTransform?: (version: string) => string;
}

/**
 * Options for applying an incident
 */
export interface ApplyIncidentOptions {
  /** The incident specification */
  incident: IncidentSpec;

  /** Registry client to use */
  registry: RegistryClient;

  /** Mappings from upstream artifacts to registry locations */
  mappings: ArtifactMapping[];

  /** If true, only preview without creating policies */
  dryRun?: boolean;

  /** Also quarantine matched packages (if registry supports it) */
  quarantine?: boolean;

  /** Also delete matched packages (if registry supports it) */
  deletePackages?: boolean;

  /** Custom policy name prefix */
  policyNamePrefix?: string;

  /** Additional tags/labels for created policies */
  policyTags?: string[];
}

/**
 * Result for a single artifact
 */
export interface ArtifactBlockResult {
  /** The original artifact from the incident */
  artifact: IncidentArtifact;

  /** The mapping used (null if no mapping found) */
  mapping: ArtifactMapping | null;

  /** Generated query rules */
  generatedRules: string[];

  /** Packages found matching the rules */
  matchedPackages: RegistryPackage[];

  /** Policies created (empty if dryRun) */
  createdPolicies: RegistryDenyPolicy[];

  /** Packages quarantined */
  quarantinedPackages: RegistryPackage[];

  /** Packages deleted */
  deletedPackages: RegistryPackage[];

  /** Any errors encountered */
  errors: string[];

  /** Whether this artifact was fully processed */
  success: boolean;
}

/**
 * Overall result of applying an incident
 */
export interface ApplyIncidentResult {
  /** Incident ID that was processed */
  incidentId: string;

  /** Incident summary */
  summary: string;

  /** Per-artifact results */
  artifacts: ArtifactBlockResult[];

  /** Total packages matched */
  totalMatchedPackages: number;

  /** Total policies created */
  totalPoliciesCreated: number;

  /** Total packages quarantined */
  totalPackagesQuarantined: number;

  /** Total packages deleted */
  totalPackagesDeleted: number;

  /** Whether the operation was a dry run */
  dryRun: boolean;

  /** Overall success */
  success: boolean;

  /** Timestamp of the operation */
  timestamp: string;
}

/**
 * Find the best mapping for an artifact
 */
export function findMappingForArtifact(
  artifact: IncidentArtifact,
  mappings: ArtifactMapping[]
): ArtifactMapping | null {
  // Try to find an exact match (name + namespace + ecosystem)
  for (const mapping of mappings) {
    const nameMatch =
      mapping.upstreamName.toLowerCase() === artifact.name.toLowerCase();
    const namespaceMatch =
      !mapping.upstreamNamespace ||
      !artifact.namespace ||
      mapping.upstreamNamespace.toLowerCase() === artifact.namespace.toLowerCase();
    const ecosystemMatch =
      !mapping.ecosystem || mapping.ecosystem === artifact.ecosystem;

    if (nameMatch && namespaceMatch && ecosystemMatch) {
      return mapping;
    }
  }

  // Try a looser match (just name)
  for (const mapping of mappings) {
    if (mapping.upstreamName.toLowerCase() === artifact.name.toLowerCase()) {
      return mapping;
    }
  }

  return null;
}

/**
 * Convert a version specifier to query fragments
 */
export function versionSpecifierToQueryFragments(
  spec: VersionSpecifier,
  packageName: string,
  ecosystem: Ecosystem
): string[] {
  switch (spec.type) {
    case "exact":
      return (spec as ExactVersionSpecifier).versions.map(
        (v) => buildExactVersionQuery(packageName, v, ecosystem)
      );

    case "range":
      return [buildRangeVersionQuery(packageName, (spec as RangeVersionSpecifier).expression, ecosystem)];

    case "hash":
      return (spec as HashVersionSpecifier).values.map(
        (h) => buildHashQuery((spec as HashVersionSpecifier).algorithm, h, ecosystem)
      );

    case "tag":
      return (spec as TagVersionSpecifier).tags.map(
        (t) => buildTagQuery(packageName, t, ecosystem)
      );

    default:
      return [];
  }
}

/**
 * Build an exact version query for the ecosystem
 */
function buildExactVersionQuery(
  packageName: string,
  version: string,
  ecosystem: Ecosystem
): string {
  // Different registries have different query syntaxes
  // This provides a reasonable default that works for many systems
  switch (ecosystem) {
    case "npm":
      return `name:${packageName} AND version:${version}`;
    case "pypi":
      return `name:${packageName} AND version:${version}`;
    case "maven":
      return `name:${packageName} AND version:${version}`;
    case "docker":
    case "oci":
      return `name:${packageName} AND tag:${version}`;
    default:
      return `name:${packageName} AND version:${version}`;
  }
}

/**
 * Build a range version query
 */
function buildRangeVersionQuery(
  packageName: string,
  expression: string,
  _ecosystem: Ecosystem
): string {
  // Range queries vary significantly by registry
  // This provides a generic format that many systems understand
  return `name:${packageName} AND version:${expression}`;
}

/**
 * Build a hash-based query
 */
function buildHashQuery(
  algorithm: string,
  hash: string,
  _ecosystem: Ecosystem
): string {
  return `${algorithm}:${hash}`;
}

/**
 * Build a tag-based query
 */
function buildTagQuery(
  packageName: string,
  tag: string,
  _ecosystem: Ecosystem
): string {
  return `name:${packageName} AND tag:${tag}`;
}

/**
 * Build all rules for an artifact
 */
export function buildRulesForArtifact(
  artifact: IncidentArtifact,
  mapping: ArtifactMapping
): string[] {
  const packageName = mapping.packageName || artifact.name;
  const rules: string[] = [];

  for (const spec of artifact.versionSpecifiers) {
    const fragments = versionSpecifierToQueryFragments(
      spec,
      packageName,
      artifact.ecosystem
    );
    rules.push(...fragments);
  }

  return rules;
}

/**
 * Generate a policy description
 */
function generatePolicyDescription(
  incident: IncidentSpec,
  artifact: IncidentArtifact
): string {
  const lines: string[] = [
    incident.summary,
    "",
    `Incident ID: ${incident.incidentId}`,
    `Severity: ${incident.severity}`,
    `Attack Type: ${incident.attackType}`,
  ];

  if (artifact.notes) {
    lines.push("", `Artifact Notes: ${artifact.notes}`);
  }

  if (incident.cveIds && incident.cveIds.length > 0) {
    lines.push("", `CVEs: ${incident.cveIds.join(", ")}`);
  }

  if (incident.sources && incident.sources.length > 0) {
    lines.push("", "Sources:");
    for (const source of incident.sources) {
      lines.push(`- ${source}`);
    }
  }

  lines.push("", `Auto-generated by Supply Chain Blocker Skill`);

  return lines.join("\n");
}

/**
 * Generate a policy name
 */
function generatePolicyName(
  incident: IncidentSpec,
  artifact: IncidentArtifact,
  prefix?: string
): string {
  const base = prefix || "Block";
  const name = artifact.namespace
    ? `${artifact.namespace}/${artifact.name}`
    : artifact.name;
  return `${base} ${name} (${incident.incidentId})`;
}

/**
 * Main orchestration function to apply an incident to a registry
 */
export async function applyIncidentToRegistry(
  options: ApplyIncidentOptions
): Promise<ApplyIncidentResult> {
  const {
    incident,
    registry,
    mappings,
    dryRun = false,
    quarantine = false,
    deletePackages = false,
    policyNamePrefix,
  } = options;

  const capabilities = registry.getCapabilities();
  const artifactResults: ArtifactBlockResult[] = [];

  let totalMatchedPackages = 0;
  let totalPoliciesCreated = 0;
  let totalPackagesQuarantined = 0;
  let totalPackagesDeleted = 0;
  let overallSuccess = true;

  for (const artifact of incident.artifacts) {
    const result: ArtifactBlockResult = {
      artifact,
      mapping: null,
      generatedRules: [],
      matchedPackages: [],
      createdPolicies: [],
      quarantinedPackages: [],
      deletedPackages: [],
      errors: [],
      success: true,
    };

    // Find mapping for this artifact
    const mapping = findMappingForArtifact(artifact, mappings);
    result.mapping = mapping;

    if (!mapping) {
      result.errors.push(
        `No mapping found for artifact: ${artifact.namespace ? artifact.namespace + "/" : ""}${artifact.name}`
      );
      result.success = false;
      overallSuccess = false;
      artifactResults.push(result);
      continue;
    }

    // Generate query rules
    const rules = buildRulesForArtifact(artifact, mapping);
    result.generatedRules = rules;

    // Search for matching packages
    for (const rule of rules) {
      try {
        const packages = await registry.searchPackages({
          organisation: mapping.organisation,
          repository: mapping.repository,
          query: rule,
          ecosystem: artifact.ecosystem,
        });
        result.matchedPackages.push(...packages);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        result.errors.push(`Search failed for rule "${rule}": ${errorMessage}`);
      }
    }

    totalMatchedPackages += result.matchedPackages.length;

    // If dry run, skip actual policy creation
    if (dryRun) {
      artifactResults.push(result);
      continue;
    }

    // Create deny policies
    if (capabilities.canCreateDenyPolicy) {
      for (const rule of rules) {
        try {
          const policy = await registry.createDenyPolicy({
            organisation: mapping.organisation,
            repository: mapping.repository,
            name: generatePolicyName(incident, artifact, policyNamePrefix),
            rule,
            description: generatePolicyDescription(incident, artifact),
            enabled: true,
            ecosystems: [artifact.ecosystem],
          });
          result.createdPolicies.push(policy);
          totalPoliciesCreated++;
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          result.errors.push(
            `Failed to create policy for rule "${rule}": ${errorMessage}`
          );
          result.success = false;
          overallSuccess = false;
        }
      }
    }

    // Quarantine packages if requested and supported
    if (quarantine && capabilities.canQuarantine && registry.quarantinePackage) {
      for (const pkg of result.matchedPackages) {
        try {
          await registry.quarantinePackage({
            packageId: pkg.id,
            reason: incident.summary,
            incidentId: incident.incidentId,
          });
          result.quarantinedPackages.push(pkg);
          totalPackagesQuarantined++;
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          result.errors.push(
            `Failed to quarantine package ${pkg.name}@${pkg.version}: ${errorMessage}`
          );
        }
      }
    }

    // Delete packages if requested and supported
    if (deletePackages && capabilities.canDelete && registry.deletePackage) {
      for (const pkg of result.matchedPackages) {
        try {
          await registry.deletePackage({
            packageId: pkg.id,
            reason: `Supply chain incident: ${incident.incidentId}`,
            keepAuditTrail: true,
          });
          result.deletedPackages.push(pkg);
          totalPackagesDeleted++;
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          result.errors.push(
            `Failed to delete package ${pkg.name}@${pkg.version}: ${errorMessage}`
          );
        }
      }
    }

    artifactResults.push(result);
  }

  return {
    incidentId: incident.incidentId,
    summary: incident.summary,
    artifacts: artifactResults,
    totalMatchedPackages,
    totalPoliciesCreated,
    totalPackagesQuarantined,
    totalPackagesDeleted,
    dryRun,
    success: overallSuccess,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Validate an incident specification
 */
export function validateIncident(incident: IncidentSpec): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!incident.incidentId || incident.incidentId.trim() === "") {
    errors.push("Incident ID is required");
  }

  if (!incident.summary || incident.summary.trim() === "") {
    errors.push("Incident summary is required");
  }

  if (!incident.artifacts || incident.artifacts.length === 0) {
    errors.push("At least one artifact is required");
  }

  for (let i = 0; i < incident.artifacts.length; i++) {
    const artifact = incident.artifacts[i];
    if (!artifact.name || artifact.name.trim() === "") {
      errors.push(`Artifact ${i + 1}: name is required`);
    }
    if (!artifact.ecosystem) {
      errors.push(`Artifact ${i + 1}: ecosystem is required`);
    }
    if (!artifact.versionSpecifiers || artifact.versionSpecifiers.length === 0) {
      errors.push(`Artifact ${i + 1}: at least one version specifier is required`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Create an incident from a CVE or advisory URL (stub for future implementation)
 */
export async function parseIncidentFromSource(
  _sourceUrl: string
): Promise<IncidentSpec | null> {
  // This would be implemented to parse various advisory formats:
  // - GitHub Security Advisories
  // - NVD CVE entries
  // - OSV format
  // - Snyk advisories
  // - etc.
  throw new Error(
    "parseIncidentFromSource is not yet implemented. Please provide an IncidentSpec directly."
  );
}
