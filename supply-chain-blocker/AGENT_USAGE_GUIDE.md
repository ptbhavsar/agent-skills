# Supply Chain Blocker Skill - Agent Usage Guide

This guide explains how an AI agent can use the Supply Chain Blocker Skill to automatically respond to supply chain security incidents by blocking malicious packages in Cloudsmith.

## Overview

When a supply chain attack is detected (e.g., compromised package, typosquatting, malicious release), an agent can:

1. Parse the security advisory into an `IncidentSpec`
2. Map affected packages to Cloudsmith repositories
3. Create deny policies to block downloads
4. Optionally quarantine or delete affected packages

## Prerequisites

- Cloudsmith account with API access
- Cloudsmith MCP server configured (or direct API access)
- Organization and repository already set up in Cloudsmith

## Step-by-Step Agent Workflow

### Step 1: Receive Security Alert

The agent receives information about a supply chain incident. This could come from:
- Security advisory feeds (GitHub, NVD, Snyk, Socket.dev)
- Manual user input
- Automated vulnerability scanners

**Example Input:**
```
Alert: Compromised npm package "event-stream" version 3.3.6 contains malicious
code targeting cryptocurrency wallets. CVE-2018-16492.
Source: https://snyk.io/vuln/npm:event-stream:20180704
```

### Step 2: Create the Incident Specification

The agent constructs an `IncidentSpec` object:

```typescript
import { IncidentSpec } from "./incident-schema";

const incident: IncidentSpec = {
  incidentId: "event-stream-2018-11-26",
  summary: "event-stream npm package compromised with cryptocurrency stealing malware",
  description:
    "The event-stream npm package was compromised through a malicious dependency " +
    "(flatmap-stream). Version 3.3.6 contains code that targets cryptocurrency " +
    "wallet applications and attempts to steal funds.",
  severity: "critical",
  attackType: "compromised-maintainer",
  artifacts: [
    {
      name: "event-stream",
      ecosystem: "npm",
      versionSpecifiers: [
        { type: "exact", versions: ["3.3.6"] }
      ],
      notes: "Contains malicious flatmap-stream dependency"
    },
    {
      name: "flatmap-stream",
      ecosystem: "npm",
      versionSpecifiers: [
        { type: "range", expression: ">=0.0.1" }  // Block all versions
      ],
      notes: "Malicious package - block entirely"
    }
  ],
  sources: [
    "https://snyk.io/vuln/npm:event-stream:20180704",
    "https://github.com/dominictarr/event-stream/issues/116",
    "https://nvd.nist.gov/vuln/detail/CVE-2018-16492"
  ],
  cveIds: ["CVE-2018-16492"],
  discoveredAt: "2018-11-26T00:00:00Z",
  compromisedEntity: "event-stream maintainer"
};
```

### Step 3: Set Up Cloudsmith Client

Create a Cloudsmith client that wraps the MCP server tools:

```typescript
import {
  RegistryClient,
  RegistryPackage,
  RegistryDenyPolicy,
  RegistryCapabilities,
  SearchPackagesParams,
  CreateDenyPolicyParams,
} from "./registry-client";

class CloudsmithMcpClient implements RegistryClient {
  readonly name = "Cloudsmith";

  constructor(
    private mcpServer: McpServer,
    private defaultOrg: string
  ) {}

  getCapabilities(): RegistryCapabilities {
    return {
      canSearch: true,
      canCreateDenyPolicy: true,
      canQuarantine: true,
      canDelete: true,
      canListDenyPolicies: true,
      supportsHashQuery: true,
      supportsRangeQuery: true,
      supportedEcosystems: [
        "npm", "pypi", "maven", "nuget", "go", "cargo",
        "docker", "raw", "helm", "alpine", "debian"
      ],
    };
  }

  async searchPackages(params: SearchPackagesParams): Promise<RegistryPackage[]> {
    const result = await this.mcpServer.callTool("cloudsmith_package_search", {
      org: params.organisation || this.defaultOrg,
      repo: params.repository,
      query: params.query,
    });

    return result.packages.map((pkg: any) => ({
      id: pkg.slug,
      name: pkg.name,
      version: pkg.version,
      ecosystem: params.ecosystem || "npm",
      organisation: params.organisation || this.defaultOrg,
      repository: params.repository,
      downloadUrl: pkg.cdn_url,
      checksums: {
        sha256: pkg.checksum_sha256,
        md5: pkg.checksum_md5,
      },
      publishedAt: pkg.uploaded_at,
    }));
  }

  async createDenyPolicy(params: CreateDenyPolicyParams): Promise<RegistryDenyPolicy> {
    const result = await this.mcpServer.callTool("cloudsmith_create_package_deny_policy", {
      org: params.organisation || this.defaultOrg,
      repo: params.repository,
      name: params.name,
      package_query_string: params.rule,
      description: params.description,
      enabled: params.enabled,
    });

    return {
      id: result.slug_perm,
      name: result.name,
      organisation: params.organisation || this.defaultOrg,
      repository: params.repository,
      rule: result.package_query_string,
      enabled: result.enabled,
      description: result.description,
      createdAt: result.created_at,
    };
  }

  async quarantinePackage(params: {
    packageId: string;
    reason: string;
    incidentId: string;
  }): Promise<void> {
    await this.mcpServer.callTool("cloudsmith_quarantine_package", {
      org: this.defaultOrg,
      package: params.packageId,
      quarantine: true,
      reason: `${params.reason} (Incident: ${params.incidentId})`,
    });
  }

  async deletePackage(params: {
    packageId: string;
    reason: string;
  }): Promise<void> {
    await this.mcpServer.callTool("cloudsmith_delete_package", {
      org: this.defaultOrg,
      package: params.packageId,
    });
  }

  async listDenyPolicies(params: {
    organisation?: string;
    repository?: string;
  }): Promise<RegistryDenyPolicy[]> {
    const result = await this.mcpServer.callTool("cloudsmith_list_package_deny_policies", {
      org: params.organisation || this.defaultOrg,
      repo: params.repository,
    });

    return result.policies.map((policy: any) => ({
      id: policy.slug_perm,
      name: policy.name,
      organisation: params.organisation || this.defaultOrg,
      repository: params.repository,
      rule: policy.package_query_string,
      enabled: policy.enabled,
      description: policy.description,
    }));
  }
}
```

### Step 4: Define Artifact Mappings

Map upstream packages to your Cloudsmith repositories:

```typescript
import { ArtifactMapping } from "./supply-chain-blocker-skill";

const cloudsmithMappings: ArtifactMapping[] = [
  // NPM packages
  {
    upstreamName: "event-stream",
    ecosystem: "npm",
    organisation: "my-company",
    repository: "npm-proxy",
  },
  {
    upstreamName: "flatmap-stream",
    ecosystem: "npm",
    organisation: "my-company",
    repository: "npm-proxy",
  },

  // PyPI packages
  {
    upstreamName: "requests",
    ecosystem: "pypi",
    organisation: "my-company",
    repository: "pypi-proxy",
  },

  // Docker images
  {
    upstreamName: "nginx",
    upstreamNamespace: "library",
    ecosystem: "docker",
    organisation: "my-company",
    repository: "docker-proxy",
    packageName: "library/nginx",
  },

  // GitHub releases / binaries
  {
    upstreamName: "trivy",
    upstreamNamespace: "aquasecurity",
    ecosystem: "github-release",
    organisation: "my-company",
    repository: "security-tools",
    packageName: "trivy",
  },
];
```

### Step 5: Execute the Blocking Operation

```typescript
import {
  applyIncidentToRegistry,
  validateIncident,
  ApplyIncidentResult,
} from "./supply-chain-blocker-skill";

async function handleSecurityIncident(
  incident: IncidentSpec,
  mcpServer: McpServer
): Promise<ApplyIncidentResult> {

  // Initialize Cloudsmith client
  const cloudsmith = new CloudsmithMcpClient(mcpServer, "my-company");

  // Validate the incident first
  const validation = validateIncident(incident);
  if (!validation.valid) {
    throw new Error(`Invalid incident: ${validation.errors.join(", ")}`);
  }

  console.log(`Processing incident: ${incident.incidentId}`);
  console.log(`Summary: ${incident.summary}`);
  console.log(`Severity: ${incident.severity}`);
  console.log(`Artifacts: ${incident.artifacts.length}`);

  // Step 1: Dry run to preview what will happen
  console.log("\n--- DRY RUN: Previewing changes ---\n");

  const preview = await applyIncidentToRegistry({
    incident,
    registry: cloudsmith,
    mappings: cloudsmithMappings,
    dryRun: true,
  });

  console.log(`Packages that would be blocked: ${preview.totalMatchedPackages}`);

  for (const artifact of preview.artifacts) {
    console.log(`\n  ${artifact.artifact.name}:`);
    if (artifact.mapping) {
      console.log(`    Repository: ${artifact.mapping.organisation}/${artifact.mapping.repository}`);
      console.log(`    Rules: ${artifact.generatedRules.join(", ")}`);
      console.log(`    Matched packages: ${artifact.matchedPackages.length}`);
      for (const pkg of artifact.matchedPackages) {
        console.log(`      - ${pkg.name}@${pkg.version}`);
      }
    } else {
      console.log(`    WARNING: No mapping found for this artifact`);
    }
  }

  // Step 2: Apply the policies (if dry run looks good)
  console.log("\n--- APPLYING: Creating deny policies ---\n");

  const result = await applyIncidentToRegistry({
    incident,
    registry: cloudsmith,
    mappings: cloudsmithMappings,
    dryRun: false,
    quarantine: true,  // Also quarantine any cached copies
    policyNamePrefix: "Security-Block",
  });

  // Step 3: Report results
  console.log("\n--- RESULTS ---\n");
  console.log(`Success: ${result.success}`);
  console.log(`Policies created: ${result.totalPoliciesCreated}`);
  console.log(`Packages quarantined: ${result.totalPackagesQuarantined}`);

  for (const artifact of result.artifacts) {
    console.log(`\n  ${artifact.artifact.name}:`);
    console.log(`    Policies created: ${artifact.createdPolicies.length}`);
    for (const policy of artifact.createdPolicies) {
      console.log(`      - ${policy.name} (${policy.id})`);
    }
    if (artifact.errors.length > 0) {
      console.log(`    Errors:`);
      for (const error of artifact.errors) {
        console.log(`      - ${error}`);
      }
    }
  }

  return result;
}
```

## Complete Agent Example

Here's a complete example of an agent function that handles supply chain incidents:

```typescript
// agent-supply-chain-blocker.ts

import {
  IncidentSpec,
  IncidentArtifact,
  Ecosystem,
} from "./incident-schema";

import {
  applyIncidentToRegistry,
  validateIncident,
  ArtifactMapping,
} from "./supply-chain-blocker-skill";

import { CloudsmithMcpClient } from "./cloudsmith-client";

/**
 * Agent configuration
 */
interface AgentConfig {
  cloudsmithOrg: string;
  mcpServer: McpServer;
  mappings: ArtifactMapping[];
  autoApply: boolean;  // If true, apply without confirmation
  notifyWebhook?: string;  // Optional webhook for notifications
}

/**
 * Supply Chain Blocker Agent
 */
class SupplyChainBlockerAgent {
  private cloudsmith: CloudsmithMcpClient;

  constructor(private config: AgentConfig) {
    this.cloudsmith = new CloudsmithMcpClient(
      config.mcpServer,
      config.cloudsmithOrg
    );
  }

  /**
   * Process a security advisory and block affected packages
   */
  async processIncident(incident: IncidentSpec): Promise<{
    success: boolean;
    message: string;
    policiesCreated: number;
    packagesBlocked: number;
  }> {
    // Validate
    const validation = validateIncident(incident);
    if (!validation.valid) {
      return {
        success: false,
        message: `Invalid incident: ${validation.errors.join(", ")}`,
        policiesCreated: 0,
        packagesBlocked: 0,
      };
    }

    // Preview first
    const preview = await applyIncidentToRegistry({
      incident,
      registry: this.cloudsmith,
      mappings: this.config.mappings,
      dryRun: true,
    });

    // Check if any packages would be affected
    if (preview.totalMatchedPackages === 0) {
      return {
        success: true,
        message: "No matching packages found in your repositories",
        policiesCreated: 0,
        packagesBlocked: 0,
      };
    }

    // Apply the blocking policies
    const result = await applyIncidentToRegistry({
      incident,
      registry: this.cloudsmith,
      mappings: this.config.mappings,
      dryRun: false,
      quarantine: true,
    });

    // Send notification if webhook configured
    if (this.config.notifyWebhook) {
      await this.sendNotification(incident, result);
    }

    return {
      success: result.success,
      message: result.success
        ? `Blocked ${result.totalMatchedPackages} packages with ${result.totalPoliciesCreated} policies`
        : `Partial success with errors: ${result.artifacts.flatMap(a => a.errors).join(", ")}`,
      policiesCreated: result.totalPoliciesCreated,
      packagesBlocked: result.totalMatchedPackages,
    };
  }

  /**
   * Quick block a single package (convenience method)
   */
  async blockPackage(params: {
    name: string;
    ecosystem: Ecosystem;
    versions: string[];
    reason: string;
  }): Promise<{ success: boolean; message: string }> {
    const incident: IncidentSpec = {
      incidentId: `manual-block-${Date.now()}`,
      summary: params.reason,
      severity: "high",
      attackType: "unknown",
      artifacts: [
        {
          name: params.name,
          ecosystem: params.ecosystem,
          versionSpecifiers: [
            { type: "exact", versions: params.versions }
          ],
        },
      ],
      sources: [],
    };

    const result = await this.processIncident(incident);
    return {
      success: result.success,
      message: result.message,
    };
  }

  /**
   * Block by hash (for binaries)
   */
  async blockByHash(params: {
    hashes: string[];
    algorithm: "sha256" | "sha512" | "sha1" | "md5";
    reason: string;
    ecosystem: Ecosystem;
  }): Promise<{ success: boolean; message: string }> {
    const incident: IncidentSpec = {
      incidentId: `hash-block-${Date.now()}`,
      summary: params.reason,
      severity: "critical",
      attackType: "binary-tampering",
      artifacts: [
        {
          name: "unknown",
          ecosystem: params.ecosystem,
          versionSpecifiers: [
            {
              type: "hash",
              algorithm: params.algorithm,
              values: params.hashes,
            }
          ],
        },
      ],
      sources: [],
    };

    const result = await this.processIncident(incident);
    return {
      success: result.success,
      message: result.message,
    };
  }

  private async sendNotification(incident: IncidentSpec, result: any): Promise<void> {
    if (!this.config.notifyWebhook) return;

    await fetch(this.config.notifyWebhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        incident_id: incident.incidentId,
        summary: incident.summary,
        severity: incident.severity,
        policies_created: result.totalPoliciesCreated,
        packages_blocked: result.totalMatchedPackages,
        success: result.success,
        timestamp: new Date().toISOString(),
      }),
    });
  }
}

// =============================================================================
// USAGE EXAMPLE
// =============================================================================

async function main() {
  // Initialize the agent
  const agent = new SupplyChainBlockerAgent({
    cloudsmithOrg: "my-company",
    mcpServer: mcpServerInstance,  // Your MCP server connection
    mappings: [
      { upstreamName: "*", ecosystem: "npm", organisation: "my-company", repository: "npm-proxy" },
      { upstreamName: "*", ecosystem: "pypi", organisation: "my-company", repository: "pypi-proxy" },
      { upstreamName: "*", ecosystem: "docker", organisation: "my-company", repository: "docker-proxy" },
    ],
    autoApply: true,
    notifyWebhook: "https://hooks.slack.com/services/xxx/yyy/zzz",
  });

  // Example 1: Process a full incident
  const incident: IncidentSpec = {
    incidentId: "colors-faker-2022-01-09",
    summary: "colors and faker npm packages intentionally corrupted by maintainer",
    severity: "high",
    attackType: "compromised-maintainer",
    artifacts: [
      {
        name: "colors",
        ecosystem: "npm",
        versionSpecifiers: [
          { type: "exact", versions: ["1.4.1", "1.4.2"] }
        ],
      },
      {
        name: "faker",
        ecosystem: "npm",
        versionSpecifiers: [
          { type: "range", expression: ">=6.6.6" }
        ],
      },
    ],
    sources: [
      "https://snyk.io/blog/open-source-npm-packages-colors-702",
    ],
  };

  const result = await agent.processIncident(incident);
  console.log(result);

  // Example 2: Quick block a single package
  const quickBlock = await agent.blockPackage({
    name: "malicious-package",
    ecosystem: "npm",
    versions: ["1.0.0"],
    reason: "Reported malware - data exfiltration",
  });
  console.log(quickBlock);

  // Example 3: Block by hash
  const hashBlock = await agent.blockByHash({
    hashes: [
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    ],
    algorithm: "sha256",
    reason: "Known malicious binary signature",
    ecosystem: "raw",
  });
  console.log(hashBlock);
}

main().catch(console.error);
```

## Cloudsmith MCP Tools Reference

The skill expects these MCP tools to be available:

| Tool | Purpose |
|------|---------|
| `cloudsmith_package_search` | Search for packages matching criteria |
| `cloudsmith_create_package_deny_policy` | Create a policy to block downloads |
| `cloudsmith_list_package_deny_policies` | List existing deny policies |
| `cloudsmith_quarantine_package` | Quarantine a specific package |
| `cloudsmith_delete_package` | Delete a package |

## Query Syntax for Cloudsmith

The skill generates queries in Cloudsmith's format:

```
# Exact version
name:lodash AND version:4.17.20

# Version range
name:lodash AND version:>=4.17.0,<4.17.21

# By hash
sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855

# Docker tag
name:nginx AND tag:1.19.0
```

## Error Handling

The agent should handle these scenarios:

```typescript
try {
  const result = await agent.processIncident(incident);

  if (!result.success) {
    // Log partial failures
    console.error(`Incident ${incident.incidentId} had errors`);

    for (const artifact of result.artifacts) {
      for (const error of artifact.errors) {
        console.error(`  ${artifact.artifact.name}: ${error}`);
      }
    }
  }
} catch (error) {
  // Handle connection/API errors
  console.error("Failed to process incident:", error);

  // Retry logic, fallback, or alert
}
```

## Best Practices for Agents

1. **Always dry run first** - Preview changes before applying
2. **Log everything** - Keep audit trails of all blocking actions
3. **Validate incidents** - Use `validateIncident()` before processing
4. **Handle partial failures** - Some artifacts may succeed while others fail
5. **Rate limit** - Avoid overwhelming the Cloudsmith API
6. **Notify stakeholders** - Send alerts when packages are blocked
7. **Review periodically** - Audit created policies and remove obsolete ones

## Integration with Security Feeds

To automate fully, connect the agent to security advisory feeds:

```typescript
// Poll security feeds
async function pollSecurityFeeds() {
  const feeds = [
    "https://api.github.com/advisories",
    "https://osv.dev/v1/query",
    "https://snyk.io/api/v1/...",
  ];

  for (const feedUrl of feeds) {
    const advisories = await fetchAdvisories(feedUrl);

    for (const advisory of advisories) {
      const incident = convertToIncidentSpec(advisory);
      await agent.processIncident(incident);
    }
  }
}

// Run every hour
setInterval(pollSecurityFeeds, 60 * 60 * 1000);
```
