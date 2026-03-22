/**
 * Generic Supply Chain Incident Schema
 * Supports any package ecosystem and binary distribution platform
 */

/**
 * Supported package ecosystems
 */
export type Ecosystem =
  | "npm"
  | "pypi"
  | "maven"
  | "nuget"
  | "go"
  | "cargo"
  | "rubygems"
  | "composer"
  | "cocoapods"
  | "hex"
  | "pub"
  | "docker"
  | "oci"
  | "github-release"
  | "github-actions"
  | "gitlab-release"
  | "homebrew"
  | "apt"
  | "rpm"
  | "apk"
  | "raw"
  | "custom";

/**
 * Version specifier for exact version matches
 */
export interface ExactVersionSpecifier {
  type: "exact";
  versions: string[];
}

/**
 * Version specifier for version ranges
 * Expression format depends on ecosystem:
 * - npm/cargo: ">=1.0.0 <2.0.0"
 * - pypi: ">=1.0.0,<2.0.0"
 * - maven: "[1.0.0,2.0.0)"
 * - go: ">=v1.0.0, <v2.0.0"
 */
export interface RangeVersionSpecifier {
  type: "range";
  expression: string;
}

/**
 * Version specifier for hash-based identification (binaries)
 * Supports multiple hash algorithms
 */
export interface HashVersionSpecifier {
  type: "hash";
  algorithm: "sha256" | "sha512" | "sha1" | "md5";
  values: string[];
}

/**
 * Version specifier for tag/label based identification
 */
export interface TagVersionSpecifier {
  type: "tag";
  tags: string[];
}

/**
 * Combined version specifier type
 */
export type VersionSpecifier =
  | ExactVersionSpecifier
  | RangeVersionSpecifier
  | HashVersionSpecifier
  | TagVersionSpecifier;

/**
 * Severity level of the incident
 */
export type IncidentSeverity = "critical" | "high" | "medium" | "low" | "unknown";

/**
 * Type of supply chain attack
 */
export type AttackType =
  | "malicious-package"
  | "compromised-maintainer"
  | "typosquatting"
  | "dependency-confusion"
  | "build-system-compromise"
  | "binary-tampering"
  | "backdoor"
  | "cryptominer"
  | "data-exfiltration"
  | "unknown";

/**
 * An artifact affected by a supply chain incident
 */
export interface IncidentArtifact {
  /** Package/binary name in the upstream registry */
  name: string;

  /** Namespace/organization/scope (e.g., @types, aquasecurity, org.apache) */
  namespace?: string;

  /** Package ecosystem */
  ecosystem: Ecosystem;

  /** Version specifiers defining affected versions */
  versionSpecifiers: VersionSpecifier[];

  /** Optional: specific file names within the package */
  affectedFiles?: string[];

  /** Optional: indicators of compromise (file hashes, signatures) */
  iocs?: {
    fileHashes?: { path: string; algorithm: string; hash: string }[];
    signatures?: string[];
    networkIndicators?: string[];
  };

  /** Notes about this specific artifact */
  notes?: string;
}

/**
 * Complete incident specification
 */
export interface IncidentSpec {
  /** Unique identifier for this incident */
  incidentId: string;

  /** Brief summary of the incident */
  summary: string;

  /** Detailed description */
  description?: string;

  /** Severity of the incident */
  severity: IncidentSeverity;

  /** Type of attack */
  attackType: AttackType;

  /** List of affected artifacts */
  artifacts: IncidentArtifact[];

  /** Source URLs (advisories, blog posts, CVEs) */
  sources: string[];

  /** CVE identifiers if available */
  cveIds?: string[];

  /** Date when the incident was discovered (ISO 8601) */
  discoveredAt?: string;

  /** Date when the incident was reported (ISO 8601) */
  reportedAt?: string;

  /** Organization/maintainer that was compromised */
  compromisedEntity?: string;

  /** Additional metadata */
  metadata?: Record<string, unknown>;
}
