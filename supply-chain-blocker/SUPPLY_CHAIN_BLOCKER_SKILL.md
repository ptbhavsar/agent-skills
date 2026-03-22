# Supply Chain Blocker Skill

A generic, registry-agnostic skill for blocking malicious packages and binaries across any package ecosystem. This skill enables automated response to supply chain security incidents by creating deny policies, quarantining packages, or removing compromised artifacts from package registries.

## Overview

The Supply Chain Blocker Skill:
- Works with **any package registry** (Cloudsmith, Artifactory, Nexus, Azure Artifacts, etc.)
- Supports **all major ecosystems** (npm, PyPI, Maven, NuGet, Go, Cargo, Docker, GitHub Releases/Actions, and more)
- Handles **multiple version specifier types** (exact versions, ranges, hashes, tags)
- Provides **dry-run mode** for safe previewing before applying changes
- Generates **detailed audit trails** for compliance and investigation

## Installation

```bash
npm install supply-chain-blocker
# or
yarn add supply-chain-blocker
```

## Quick Start

```typescript
import {
  applyIncidentToRegistry,
  IncidentSpec,
  ArtifactMapping,
} from "supply-chain-blocker";

// Define the incident
const incident: IncidentSpec = {
  incidentId: "malware-2026-001",
  summary: "Malicious package discovered",
  severity: "critical",
  attackType: "malicious-package",
  artifacts: [
    {
      name: "evil-package",
      ecosystem: "npm",
      versionSpecifiers: [{ type: "exact", versions: ["1.0.0", "1.0.1"] }],
    },
  ],
  sources: ["https://advisory.example.com/123"],
};

// Define how upstream packages map to your registry
const mappings: ArtifactMapping[] = [
  {
    upstreamName: "evil-package",
    ecosystem: "npm",
    organisation: "my-org",
    repository: "npm-proxy",
  },
];

// Apply the incident (dry run first)
const result = await applyIncidentToRegistry({
  incident,
  registry: myRegistryClient, // Your registry client implementation
  mappings,
  dryRun: true,
});

console.log(`Matched ${result.totalMatchedPackages} packages`);
```

## Data Models

### IncidentSpec

The main input describing a supply chain security incident.

```typescript
interface IncidentSpec {
  incidentId: string;        // Unique identifier (e.g., "trivy-2026-03-19")
  summary: string;           // Brief description
  description?: string;      // Detailed description
  severity: "critical" | "high" | "medium" | "low" | "unknown";
  attackType: AttackType;    // Type of attack
  artifacts: IncidentArtifact[];  // Affected packages/binaries
  sources: string[];         // Advisory URLs
  cveIds?: string[];         // Related CVE identifiers
  discoveredAt?: string;     // ISO 8601 timestamp
  compromisedEntity?: string; // Affected organization/maintainer
}
```

### IncidentArtifact

Describes a single affected package or binary.

```typescript
interface IncidentArtifact {
  name: string;              // Package name
  namespace?: string;        // Scope/org (e.g., "@types", "aquasecurity")
  ecosystem: Ecosystem;      // npm, pypi, maven, docker, etc.
  versionSpecifiers: VersionSpecifier[];
  affectedFiles?: string[];  // Specific files within package
  iocs?: {                   // Indicators of Compromise
    fileHashes?: { path: string; algorithm: string; hash: string }[];
    signatures?: string[];
    networkIndicators?: string[];
  };
  notes?: string;
}
```

### Version Specifiers

Four types of version identification:

```typescript
// Exact versions
{ type: "exact", versions: ["1.0.0", "1.0.1", "1.0.2"] }

// Version ranges (ecosystem-specific syntax)
{ type: "range", expression: ">=1.0.0,<2.0.0" }

// Hash-based (for binaries)
{ type: "hash", algorithm: "sha256", values: ["abc123...", "def456..."] }

// Tag-based (for containers)
{ type: "tag", tags: ["latest", "1.0", "alpine"] }
```

### Attack Types

Supported attack classifications:

- `malicious-package` - Package designed to be malicious
- `compromised-maintainer` - Legitimate package with compromised credentials
- `typosquatting` - Misspelled package names
- `dependency-confusion` - Private/public namespace conflicts
- `build-system-compromise` - CI/CD pipeline compromise
- `binary-tampering` - Modified binaries
- `backdoor` - Hidden unauthorized access
- `cryptominer` - Cryptocurrency mining payload
- `data-exfiltration` - Data theft
- `unknown` - Unclassified

## ApplyIncidentOptions

Configuration for applying an incident.

```typescript
interface ApplyIncidentOptions {
  incident: IncidentSpec;          // The incident to apply
  registry: RegistryClient;        // Registry client implementation
  mappings: ArtifactMapping[];     // Upstream to registry mappings
  dryRun?: boolean;                // Preview only (default: false)
  quarantine?: boolean;            // Also quarantine packages
  deletePackages?: boolean;        // Also delete packages
  policyNamePrefix?: string;       // Custom policy name prefix
  policyTags?: string[];           // Additional policy tags
}
```

## ApplyIncidentResult

The result of applying an incident.

```typescript
interface ApplyIncidentResult {
  incidentId: string;
  summary: string;
  artifacts: ArtifactBlockResult[];
  totalMatchedPackages: number;
  totalPoliciesCreated: number;
  totalPackagesQuarantined: number;
  totalPackagesDeleted: number;
  dryRun: boolean;
  success: boolean;
  timestamp: string;
}
```

## Operating Modes

### Dry Run Mode (`dryRun: true`)

Preview what would happen without making changes:

```typescript
const result = await applyIncidentToRegistry({
  incident,
  registry,
  mappings,
  dryRun: true,
});

// Result contains:
// - generatedRules: Query strings that would be used
// - matchedPackages: Packages that match the criteria
// - createdPolicies: [] (empty in dry run)
```

### Apply Mode (`dryRun: false`)

Actually create deny policies and optionally quarantine/delete packages:

```typescript
const result = await applyIncidentToRegistry({
  incident,
  registry,
  mappings,
  dryRun: false,
  quarantine: true,  // Also quarantine matched packages
});

// Result contains:
// - createdPolicies: Policies created in the registry
// - quarantinedPackages: Packages moved to quarantine
```

## Implementing a Registry Client

To use this skill with your registry, implement the `RegistryClient` interface:

```typescript
interface RegistryClient {
  readonly name: string;

  getCapabilities(): RegistryCapabilities;

  searchPackages(params: SearchPackagesParams): Promise<RegistryPackage[]>;

  createDenyPolicy(params: CreateDenyPolicyParams): Promise<RegistryDenyPolicy>;

  // Optional methods
  listDenyPolicies?(params: {...}): Promise<RegistryDenyPolicy[]>;
  quarantinePackage?(params: {...}): Promise<void>;
  deletePackage?(params: {...}): Promise<void>;
  validateConnection?(): Promise<{ valid: boolean; message: string }>;
}
```

### Example: Cloudsmith Implementation

```typescript
class CloudsmithClient implements RegistryClient {
  readonly name = "Cloudsmith";

  constructor(private apiKey: string) {}

  getCapabilities() {
    return {
      canSearch: true,
      canCreateDenyPolicy: true,
      canQuarantine: true,
      canDelete: true,
      canListDenyPolicies: true,
      supportsHashQuery: true,
      supportsRangeQuery: true,
      supportedEcosystems: ["npm", "pypi", "maven", "docker", /* ... */],
    };
  }

  async searchPackages(params) {
    // Call Cloudsmith API or MCP server
    return await cloudsmithMcp.searchPackages(params);
  }

  async createDenyPolicy(params) {
    return await cloudsmithMcp.createDenyPolicy(params);
  }
}
```

## Artifact Mappings

Map upstream package identifiers to your registry locations:

```typescript
const mappings: ArtifactMapping[] = [
  {
    upstreamName: "lodash",           // Upstream package name
    upstreamNamespace: undefined,     // No namespace for lodash
    ecosystem: "npm",                 // Match npm ecosystem
    organisation: "my-company",       // Your Cloudsmith org
    repository: "npm-mirror",         // Your repository
    packageName: "lodash",            // Same name in your registry
  },
  {
    upstreamName: "trivy",
    upstreamNamespace: "aquasecurity",
    ecosystem: "github-release",
    organisation: "my-company",
    repository: "binaries",
    packageName: "aquasecurity-trivy", // Different name in registry
  },
];
```

## How to Use with an Agent

### Integration Pattern

The agent should:

1. **Parse security advisories** into an `IncidentSpec` format
2. **Load artifact mappings** from configuration
3. **Initialize the registry client** bound to your package registry (via MCP or API)
4. **Call `applyIncidentToRegistry`** with appropriate options
5. **Report results** back to the user or logging system

### Example Agent Workflow

```typescript
// Agent receives: "Block the compromised trivy packages from our registry"

// 1. Parse the security advisory (from URL or structured input)
const incident = await parseSecurityAdvisory(advisoryUrl);

// 2. Load mappings from config
const mappings = await loadArtifactMappings();

// 3. Connect to registry via MCP
const registry = new CloudsmithMcpClient();

// 4. First do a dry run
const preview = await applyIncidentToRegistry({
  incident,
  registry,
  mappings,
  dryRun: true,
});

// 5. Report preview to user
console.log(`Found ${preview.totalMatchedPackages} affected packages`);

// 6. If approved, apply for real
const result = await applyIncidentToRegistry({
  incident,
  registry,
  mappings,
  dryRun: false,
});

// 7. Report final results
console.log(`Created ${result.totalPoliciesCreated} deny policies`);
```

### MCP Server Integration

When using with an MCP server for registry operations:

```typescript
// The CloudsmithClient wraps MCP tool calls
const registry: RegistryClient = {
  name: "Cloudsmith-MCP",

  async searchPackages(params) {
    return await mcpServer.callTool("cloudsmith_search_packages", params);
  },

  async createDenyPolicy(params) {
    return await mcpServer.callTool("cloudsmith_create_deny_policy", params);
  },
};
```

## Supported Ecosystems

| Ecosystem | Version Specifiers | Hash Queries | Notes |
|-----------|-------------------|--------------|-------|
| npm | exact, range | Yes | semver ranges |
| pypi | exact, range | Yes | PEP 440 ranges |
| maven | exact, range | Yes | Maven version ranges |
| nuget | exact, range | Yes | NuGet version ranges |
| go | exact, range | Yes | Go module versions |
| cargo | exact, range | Yes | Rust/Cargo semver |
| docker | exact, tag, hash | Yes | Container images |
| oci | exact, tag, hash | Yes | OCI artifacts |
| github-release | exact, hash | Yes | Binary releases |
| github-actions | exact, range | No | Action versions |
| rubygems | exact, range | Yes | Ruby gems |
| composer | exact, range | Yes | PHP packages |

## Error Handling

The skill handles errors gracefully and reports them per-artifact:

```typescript
const result = await applyIncidentToRegistry({ ... });

for (const artifact of result.artifacts) {
  if (!artifact.success) {
    console.error(`Failed for ${artifact.artifact.name}:`);
    for (const error of artifact.errors) {
      console.error(`  - ${error}`);
    }
  }
}
```

## Validation

Validate incidents before applying:

```typescript
import { validateIncident } from "supply-chain-blocker";

const validation = validateIncident(incident);
if (!validation.valid) {
  console.error("Invalid incident:", validation.errors);
  return;
}
```

## Best Practices

1. **Always dry run first** - Preview changes before applying
2. **Use specific version specifiers** - Avoid overly broad ranges
3. **Include IOCs when available** - Hash-based blocking is more precise
4. **Document sources** - Include advisory URLs for audit trails
5. **Test mappings** - Verify upstream-to-registry mappings are correct
6. **Monitor results** - Check that policies are effective

## License

MIT
