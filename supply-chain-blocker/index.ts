/**
 * Supply Chain Blocker Skill
 *
 * A generic, registry-agnostic skill for blocking malicious packages
 * and binaries across any package ecosystem.
 */

// Incident schema exports
export {
  Ecosystem,
  ExactVersionSpecifier,
  RangeVersionSpecifier,
  HashVersionSpecifier,
  TagVersionSpecifier,
  VersionSpecifier,
  IncidentSeverity,
  AttackType,
  IncidentArtifact,
  IncidentSpec,
} from "./incident-schema";

// Registry client exports
export {
  RegistryPackage,
  RegistryDenyPolicy,
  SearchPackagesParams,
  CreateDenyPolicyParams,
  QuarantinePackageParams,
  DeletePackageParams,
  BulkOperationResult,
  RegistryCapabilities,
  RegistryClient,
  RegistryClientFactory,
  RegistryClientRegistry,
} from "./registry-client";

// Main skill exports
export {
  ArtifactMapping,
  ApplyIncidentOptions,
  ArtifactBlockResult,
  ApplyIncidentResult,
  applyIncidentToRegistry,
  findMappingForArtifact,
  buildRulesForArtifact,
  versionSpecifierToQueryFragments,
  validateIncident,
  parseIncidentFromSource,
} from "./supply-chain-blocker-skill";

// Cloudsmith client exports
export {
  CloudsmithClient,
  CloudsmithClientConfig,
  McpServer,
  createCloudsmithClient,
} from "./cloudsmith-client";
