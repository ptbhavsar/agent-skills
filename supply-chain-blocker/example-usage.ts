/**
 * Example Usage of Supply Chain Blocker Skill
 * Demonstrates how to use the skill with different scenarios
 */

import {
  IncidentSpec,
} from "./incident-schema";

import {
  RegistryClient,
  RegistryPackage,
  RegistryDenyPolicy,
  RegistryCapabilities,
  SearchPackagesParams,
  CreateDenyPolicyParams,
} from "./registry-client";

import {
  applyIncidentToRegistry,
  ArtifactMapping,
  validateIncident,
} from "./supply-chain-blocker-skill";

// =============================================================================
// Example 1: Trivy Compromise Incident (GitHub Releases + Actions)
// =============================================================================

const trivyIncident: IncidentSpec = {
  incidentId: "trivy-teampcp-2026-03-19",
  summary: "TeamPCP compromise of Aqua Trivy binaries and GitHub Actions",
  description:
    "Malicious versions of Trivy were published after maintainer account compromise. " +
    "The compromised versions contain backdoor code that exfiltrates environment variables.",
  severity: "critical",
  attackType: "compromised-maintainer",
  artifacts: [
    {
      name: "trivy",
      namespace: "aquasecurity",
      ecosystem: "github-release",
      versionSpecifiers: [{ type: "exact", versions: ["0.69.4"] }],
      iocs: {
        fileHashes: [
          {
            path: "trivy",
            algorithm: "sha256",
            hash: "abc123def456...",
          },
        ],
      },
      notes: "Compromised binary with backdoor",
    },
    {
      name: "trivy-action",
      namespace: "aquasecurity",
      ecosystem: "github-actions",
      versionSpecifiers: [
        { type: "range", expression: ">=0.0.1,<=0.34.2" },
      ],
      notes: "All versions before the compromise was detected",
    },
  ],
  sources: [
    "https://stepsecurity.io/blog/trivy-compromised-a-second-time---malicious-v0-69-4-release",
    "https://socket.dev/supply-chain-attacks/trivy-github-actions-compromise",
  ],
  cveIds: ["CVE-2026-XXXX"],
  discoveredAt: "2026-03-19T10:00:00Z",
  compromisedEntity: "aquasecurity",
};

// =============================================================================
// Example 2: NPM Typosquatting Incident
// =============================================================================

const npmTyposquatIncident: IncidentSpec = {
  incidentId: "npm-typosquat-2026-03-15",
  summary: "Typosquatting packages targeting lodash users",
  severity: "high",
  attackType: "typosquatting",
  artifacts: [
    {
      name: "lodahs",
      ecosystem: "npm",
      versionSpecifiers: [{ type: "range", expression: ">=0.0.1" }],
      notes: "Typosquat of lodash",
    },
    {
      name: "1odash",
      ecosystem: "npm",
      versionSpecifiers: [{ type: "range", expression: ">=0.0.1" }],
      notes: "Typosquat of lodash (number 1 instead of letter l)",
    },
    {
      name: "lodash-utils",
      ecosystem: "npm",
      versionSpecifiers: [
        { type: "exact", versions: ["1.0.0", "1.0.1", "1.0.2"] },
      ],
      notes: "Malicious package masquerading as lodash utility",
    },
  ],
  sources: ["https://snyk.io/blog/npm-typosquatting-lodash"],
};

// =============================================================================
// Example 3: PyPI Malicious Package
// =============================================================================

const _pypiMalwareIncident: IncidentSpec = {
  incidentId: "pypi-cryptominer-2026-03-10",
  summary: "Cryptominer hidden in popular looking packages",
  severity: "high",
  attackType: "cryptominer",
  artifacts: [
    {
      name: "colourama",
      ecosystem: "pypi",
      versionSpecifiers: [{ type: "range", expression: ">=0.0.1" }],
      notes: "Typosquat of colorama with embedded cryptominer",
    },
    {
      name: "python-sqlite",
      ecosystem: "pypi",
      versionSpecifiers: [
        { type: "exact", versions: ["1.0.0", "1.1.0", "2.0.0"] },
      ],
      iocs: {
        networkIndicators: ["pool.minexmr.com:4444"],
      },
    },
  ],
  sources: ["https://blog.phylum.io/pypi-cryptominer-campaign"],
};

// =============================================================================
// Example 4: Docker Image with Backdoor
// =============================================================================

const dockerBackdoorIncident: IncidentSpec = {
  incidentId: "docker-backdoor-2026-03-05",
  summary: "Compromised Docker images with reverse shell",
  severity: "critical",
  attackType: "backdoor",
  artifacts: [
    {
      name: "nginx",
      namespace: "malicious-user",
      ecosystem: "docker",
      versionSpecifiers: [
        { type: "tag", tags: ["latest", "1.25", "1.24", "alpine"] },
        {
          type: "hash",
          algorithm: "sha256",
          values: ["sha256:abc123...", "sha256:def456..."],
        },
      ],
    },
  ],
  sources: ["https://sysdig.com/blog/malicious-docker-images"],
};

// =============================================================================
// Mock Registry Client (for demonstration)
// =============================================================================

class MockRegistryClient implements RegistryClient {
  readonly name = "MockRegistry";

  getCapabilities(): RegistryCapabilities {
    return {
      canSearch: true,
      canCreateDenyPolicy: true,
      canQuarantine: true,
      canDelete: false,
      canListDenyPolicies: true,
      supportsHashQuery: true,
      supportsRangeQuery: true,
      supportedEcosystems: [
        "npm",
        "pypi",
        "maven",
        "docker",
        "github-release",
        "github-actions",
      ],
    };
  }

  async searchPackages(params: SearchPackagesParams): Promise<RegistryPackage[]> {
    console.log(`[MockRegistry] Searching packages:`);
    console.log(`  Organisation: ${params.organisation || "(default)"}`);
    console.log(`  Repository: ${params.repository || "(default)"}`);
    console.log(`  Query: ${params.query}`);
    console.log(`  Ecosystem: ${params.ecosystem || "(any)"}`);

    // Simulate finding some packages
    return [
      {
        id: `pkg-${Date.now()}`,
        name: "simulated-package",
        version: "1.0.0",
        ecosystem: params.ecosystem || "npm",
        organisation: params.organisation,
        repository: params.repository,
      },
    ];
  }

  async createDenyPolicy(
    params: CreateDenyPolicyParams
  ): Promise<RegistryDenyPolicy> {
    console.log(`[MockRegistry] Creating deny policy:`);
    console.log(`  Name: ${params.name}`);
    console.log(`  Rule: ${params.rule}`);
    console.log(`  Enabled: ${params.enabled}`);
    console.log(`  Description: ${params.description?.substring(0, 100)}...`);

    return {
      id: `policy-${Date.now()}`,
      name: params.name,
      organisation: params.organisation,
      repository: params.repository,
      rule: params.rule,
      enabled: params.enabled,
      description: params.description,
    };
  }

  async listDenyPolicies(): Promise<RegistryDenyPolicy[]> {
    return [];
  }
}

// =============================================================================
// Example Artifact Mappings
// =============================================================================

const exampleMappings: ArtifactMapping[] = [
  // Trivy mappings
  {
    upstreamName: "trivy",
    upstreamNamespace: "aquasecurity",
    ecosystem: "github-release",
    organisation: "my-org",
    repository: "github-releases",
  },
  {
    upstreamName: "trivy-action",
    upstreamNamespace: "aquasecurity",
    ecosystem: "github-actions",
    organisation: "my-org",
    repository: "github-actions",
  },
  // NPM mappings
  {
    upstreamName: "lodahs",
    ecosystem: "npm",
    organisation: "my-org",
    repository: "npm-proxy",
  },
  {
    upstreamName: "1odash",
    ecosystem: "npm",
    organisation: "my-org",
    repository: "npm-proxy",
  },
  {
    upstreamName: "lodash-utils",
    ecosystem: "npm",
    organisation: "my-org",
    repository: "npm-proxy",
  },
  // PyPI mappings
  {
    upstreamName: "colourama",
    ecosystem: "pypi",
    organisation: "my-org",
    repository: "pypi-proxy",
  },
  {
    upstreamName: "python-sqlite",
    ecosystem: "pypi",
    organisation: "my-org",
    repository: "pypi-proxy",
  },
  // Docker mappings
  {
    upstreamName: "nginx",
    upstreamNamespace: "malicious-user",
    ecosystem: "docker",
    organisation: "my-org",
    repository: "docker-proxy",
    packageName: "malicious-user/nginx",
  },
];

// =============================================================================
// Run Examples
// =============================================================================

async function runExamples() {
  const registry = new MockRegistryClient();

  console.log("=".repeat(80));
  console.log("Supply Chain Blocker Skill - Example Usage");
  console.log("=".repeat(80));

  // Validate incident first
  console.log("\n--- Validating Trivy Incident ---");
  const validation = validateIncident(trivyIncident);
  console.log(`Valid: ${validation.valid}`);
  if (!validation.valid) {
    console.log(`Errors: ${validation.errors.join(", ")}`);
    return;
  }

  // Example 1: Dry run for Trivy incident
  console.log("\n--- Example 1: Trivy Incident (Dry Run) ---\n");
  const trivyResult = await applyIncidentToRegistry({
    incident: trivyIncident,
    registry,
    mappings: exampleMappings,
    dryRun: true,
  });

  console.log("\nResult Summary:");
  console.log(`  Incident ID: ${trivyResult.incidentId}`);
  console.log(`  Dry Run: ${trivyResult.dryRun}`);
  console.log(`  Success: ${trivyResult.success}`);
  console.log(`  Total Matched Packages: ${trivyResult.totalMatchedPackages}`);
  console.log(`  Artifacts Processed: ${trivyResult.artifacts.length}`);

  for (const artifactResult of trivyResult.artifacts) {
    console.log(`\n  Artifact: ${artifactResult.artifact.name}`);
    console.log(`    Mapping Found: ${artifactResult.mapping !== null}`);
    console.log(`    Rules Generated: ${artifactResult.generatedRules.length}`);
    console.log(`    Packages Matched: ${artifactResult.matchedPackages.length}`);
    if (artifactResult.errors.length > 0) {
      console.log(`    Errors: ${artifactResult.errors.join(", ")}`);
    }
  }

  // Example 2: Actually apply the incident (create policies)
  console.log("\n--- Example 2: NPM Typosquat Incident (Apply Policies) ---\n");
  const npmResult = await applyIncidentToRegistry({
    incident: npmTyposquatIncident,
    registry,
    mappings: exampleMappings,
    dryRun: false,
    policyNamePrefix: "Security-Block",
  });

  console.log("\nResult Summary:");
  console.log(`  Policies Created: ${npmResult.totalPoliciesCreated}`);
  console.log(`  Success: ${npmResult.success}`);

  // Example 3: Show handling of unmapped artifacts
  console.log("\n--- Example 3: Docker Incident (No Mapping) ---\n");
  const dockerResult = await applyIncidentToRegistry({
    incident: dockerBackdoorIncident,
    registry,
    mappings: [], // Empty mappings to show error handling
    dryRun: true,
  });

  console.log("\nResult Summary:");
  console.log(`  Success: ${dockerResult.success}`);
  for (const artifactResult of dockerResult.artifacts) {
    if (artifactResult.errors.length > 0) {
      console.log(`  Errors: ${artifactResult.errors.join(", ")}`);
    }
  }

  console.log("\n" + "=".repeat(80));
  console.log("Examples completed!");
  console.log("=".repeat(80));
}

// Run if executed directly
runExamples().catch(console.error);
