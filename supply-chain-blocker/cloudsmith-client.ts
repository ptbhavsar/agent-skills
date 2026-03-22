/**
 * Cloudsmith Registry Client Implementation
 *
 * This client wraps Cloudsmith MCP server tools or can be used with direct API calls.
 * Implement the McpServer interface with your actual MCP connection.
 */

import {
  RegistryClient,
  RegistryPackage,
  RegistryDenyPolicy,
  RegistryCapabilities,
  SearchPackagesParams,
  CreateDenyPolicyParams,
  QuarantinePackageParams,
  DeletePackageParams,
} from "./registry-client";

import { Ecosystem } from "./incident-schema";

/**
 * MCP Server interface - implement this with your MCP connection
 */
export interface McpServer {
  callTool(toolName: string, params: Record<string, unknown>): Promise<any>;
}

/**
 * Cloudsmith API response types
 */
interface CloudsmithPackageResponse {
  slug: string;
  slug_perm: string;
  name: string;
  version: string;
  cdn_url?: string;
  checksum_sha256?: string;
  checksum_sha512?: string;
  checksum_md5?: string;
  uploaded_at?: string;
  is_quarantined?: boolean;
  format?: string;
}

interface CloudsmithPolicyResponse {
  slug_perm: string;
  name: string;
  package_query_string: string;
  enabled: boolean;
  description?: string;
  created_at?: string;
  updated_at?: string;
}

/**
 * Cloudsmith client configuration
 */
export interface CloudsmithClientConfig {
  /** Default organization to use */
  organisation: string;

  /** MCP server instance */
  mcpServer?: McpServer;

  /** Direct API key (alternative to MCP) */
  apiKey?: string;

  /** API base URL (default: https://api.cloudsmith.io/v1) */
  apiBaseUrl?: string;
}

/**
 * Cloudsmith Registry Client
 *
 * Usage with MCP:
 * ```typescript
 * const client = new CloudsmithClient({
 *   organisation: "my-org",
 *   mcpServer: myMcpServerInstance,
 * });
 * ```
 *
 * Usage with direct API:
 * ```typescript
 * const client = new CloudsmithClient({
 *   organisation: "my-org",
 *   apiKey: "your-api-key",
 * });
 * ```
 */
export class CloudsmithClient implements RegistryClient {
  readonly name = "Cloudsmith";

  private organisation: string;
  private mcpServer?: McpServer;
  private apiKey?: string;
  private apiBaseUrl: string;

  constructor(config: CloudsmithClientConfig) {
    this.organisation = config.organisation;
    this.mcpServer = config.mcpServer;
    this.apiKey = config.apiKey;
    this.apiBaseUrl = config.apiBaseUrl || "https://api.cloudsmith.io/v1";

    if (!this.mcpServer && !this.apiKey) {
      throw new Error("Either mcpServer or apiKey must be provided");
    }
  }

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
        "npm",
        "pypi",
        "maven",
        "nuget",
        "go",
        "cargo",
        "rubygems",
        "composer",
        "docker",
        "oci",
        "raw",
        "apt",
        "rpm",
        "apk",
      ],
    };
  }

  async searchPackages(params: SearchPackagesParams): Promise<RegistryPackage[]> {
    const org = params.organisation || this.organisation;
    const repo = params.repository;

    if (!repo) {
      throw new Error("Repository is required for Cloudsmith package search");
    }

    let packages: CloudsmithPackageResponse[];

    if (this.mcpServer) {
      const result = await this.mcpServer.callTool("cloudsmith_package_search", {
        org,
        repo,
        query: params.query,
        page_size: params.limit || 100,
      });
      packages = result.packages || result;
    } else {
      packages = await this.apiRequest<CloudsmithPackageResponse[]>(
        `packages/${org}/${repo}/?query=${encodeURIComponent(params.query)}`
      );
    }

    return packages.map((pkg) => this.mapPackageResponse(pkg, org, repo, params.ecosystem));
  }

  async createDenyPolicy(params: CreateDenyPolicyParams): Promise<RegistryDenyPolicy> {
    const org = params.organisation || this.organisation;
    const repo = params.repository;

    if (!repo) {
      throw new Error("Repository is required for creating deny policy");
    }

    let policy: CloudsmithPolicyResponse;

    if (this.mcpServer) {
      policy = await this.mcpServer.callTool("cloudsmith_create_package_deny_policy", {
        org,
        repo,
        name: params.name,
        package_query_string: params.rule,
        description: params.description,
        enabled: params.enabled,
      });
    } else {
      policy = await this.apiRequest<CloudsmithPolicyResponse>(
        `orgs/${org}/package-deny-policy/`,
        "POST",
        {
          name: params.name,
          package_query_string: params.rule,
          description: params.description,
          enabled: params.enabled,
          repository: repo,
        }
      );
    }

    return this.mapPolicyResponse(policy, org, repo);
  }

  async listDenyPolicies(params: {
    organisation?: string;
    repository?: string;
  }): Promise<RegistryDenyPolicy[]> {
    const org = params.organisation || this.organisation;

    let policies: CloudsmithPolicyResponse[];

    if (this.mcpServer) {
      const result = await this.mcpServer.callTool("cloudsmith_list_package_deny_policies", {
        org,
        repo: params.repository,
      });
      policies = result.policies || result;
    } else {
      const endpoint = params.repository
        ? `orgs/${org}/package-deny-policy/?repository=${params.repository}`
        : `orgs/${org}/package-deny-policy/`;
      policies = await this.apiRequest<CloudsmithPolicyResponse[]>(endpoint);
    }

    return policies.map((p) => this.mapPolicyResponse(p, org, params.repository));
  }

  async quarantinePackage(params: QuarantinePackageParams): Promise<void> {
    if (this.mcpServer) {
      await this.mcpServer.callTool("cloudsmith_quarantine_package", {
        org: this.organisation,
        package: params.packageId,
        quarantine: true,
      });
    } else {
      await this.apiRequest(
        `packages/${this.organisation}/-/${params.packageId}/quarantine/`,
        "POST",
        { is_quarantined: true }
      );
    }
  }

  async deletePackage(params: DeletePackageParams): Promise<void> {
    if (this.mcpServer) {
      await this.mcpServer.callTool("cloudsmith_delete_package", {
        org: this.organisation,
        package: params.packageId,
      });
    } else {
      await this.apiRequest(
        `packages/${this.organisation}/-/${params.packageId}/`,
        "DELETE"
      );
    }
  }

  async validateConnection(): Promise<{ valid: boolean; message: string }> {
    try {
      if (this.mcpServer) {
        await this.mcpServer.callTool("cloudsmith_org_info", {
          org: this.organisation,
        });
      } else {
        await this.apiRequest(`orgs/${this.organisation}/`);
      }
      return { valid: true, message: "Connection successful" };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { valid: false, message: `Connection failed: ${message}` };
    }
  }

  // =========================================================================
  // Private helpers
  // =========================================================================

  private mapPackageResponse(
    pkg: CloudsmithPackageResponse,
    org: string,
    repo: string,
    ecosystem?: Ecosystem
  ): RegistryPackage {
    return {
      id: pkg.slug_perm || pkg.slug,
      name: pkg.name,
      version: pkg.version,
      ecosystem: ecosystem || this.formatToEcosystem(pkg.format),
      organisation: org,
      repository: repo,
      downloadUrl: pkg.cdn_url,
      checksums: {
        sha256: pkg.checksum_sha256,
        sha512: pkg.checksum_sha512,
        md5: pkg.checksum_md5,
      },
      publishedAt: pkg.uploaded_at,
      metadata: {
        isQuarantined: pkg.is_quarantined,
      },
    };
  }

  private mapPolicyResponse(
    policy: CloudsmithPolicyResponse,
    org: string,
    repo?: string
  ): RegistryDenyPolicy {
    return {
      id: policy.slug_perm,
      name: policy.name,
      organisation: org,
      repository: repo,
      rule: policy.package_query_string,
      enabled: policy.enabled,
      description: policy.description,
      createdAt: policy.created_at,
    };
  }

  private formatToEcosystem(format?: string): Ecosystem {
    const mapping: Record<string, Ecosystem> = {
      npm: "npm",
      python: "pypi",
      maven: "maven",
      nuget: "nuget",
      go: "go",
      cargo: "cargo",
      ruby: "rubygems",
      composer: "composer",
      docker: "docker",
      helm: "raw",
      deb: "apt",
      rpm: "rpm",
      alpine: "apk",
      raw: "raw",
    };
    return mapping[format?.toLowerCase() || ""] || "raw";
  }

  private async apiRequest<T>(
    endpoint: string,
    method: string = "GET",
    body?: Record<string, unknown>
  ): Promise<T> {
    const url = `${this.apiBaseUrl}/${endpoint}`;

    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Cloudsmith API error (${response.status}): ${error}`);
    }

    if (method === "DELETE") {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }
}

/**
 * Factory function to create a Cloudsmith client
 */
export function createCloudsmithClient(config: CloudsmithClientConfig): RegistryClient {
  return new CloudsmithClient(config);
}
