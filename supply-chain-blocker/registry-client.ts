/**
 * Generic Registry Client Interface
 * Abstract interface for any package registry or binary repository
 */

import { Ecosystem } from "./incident-schema";

/**
 * Represents a package/artifact in a registry
 */
export interface RegistryPackage {
  /** Registry-specific identifier */
  id: string;

  /** Package name */
  name: string;

  /** Namespace/scope/organization */
  namespace?: string;

  /** Package version */
  version: string;

  /** Ecosystem type */
  ecosystem: Ecosystem;

  /** Registry organization/tenant */
  organisation?: string;

  /** Repository within the organization */
  repository?: string;

  /** Download URL if available */
  downloadUrl?: string;

  /** Package checksums */
  checksums?: {
    sha256?: string;
    sha512?: string;
    sha1?: string;
    md5?: string;
  };

  /** Publication timestamp */
  publishedAt?: string;

  /** Additional registry-specific metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Represents a deny/block policy in a registry
 */
export interface RegistryDenyPolicy {
  /** Policy identifier */
  id: string;

  /** Human-readable name */
  name: string;

  /** Organization/tenant this policy applies to */
  organisation?: string;

  /** Repository this policy applies to */
  repository?: string;

  /** The rule/query string used to match packages */
  rule: string;

  /** Whether the policy is active */
  enabled: boolean;

  /** Description of why this policy exists */
  description?: string;

  /** Ecosystem(s) this policy applies to */
  ecosystems?: Ecosystem[];

  /** When the policy was created */
  createdAt?: string;

  /** Who created the policy */
  createdBy?: string;

  /** Additional registry-specific metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Parameters for searching packages
 */
export interface SearchPackagesParams {
  /** Organization/tenant to search within */
  organisation?: string;

  /** Repository to search within */
  repository?: string;

  /** Search query (format depends on registry) */
  query: string;

  /** Filter by ecosystem */
  ecosystem?: Ecosystem;

  /** Maximum results to return */
  limit?: number;
}

/**
 * Parameters for creating a deny policy
 */
export interface CreateDenyPolicyParams {
  /** Organization/tenant */
  organisation?: string;

  /** Repository */
  repository?: string;

  /** Policy name */
  name: string;

  /** Rule/query string to match packages */
  rule: string;

  /** Policy description */
  description?: string;

  /** Whether to enable immediately */
  enabled: boolean;

  /** Ecosystems to apply to */
  ecosystems?: Ecosystem[];

  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Parameters for quarantining a package
 */
export interface QuarantinePackageParams {
  /** Package identifier */
  packageId: string;

  /** Reason for quarantine */
  reason: string;

  /** Incident ID */
  incidentId: string;
}

/**
 * Parameters for deleting/removing a package
 */
export interface DeletePackageParams {
  /** Package identifier */
  packageId: string;

  /** Reason for deletion */
  reason: string;

  /** Whether to keep audit trail */
  keepAuditTrail?: boolean;
}

/**
 * Result of a bulk operation
 */
export interface BulkOperationResult<T> {
  succeeded: T[];
  failed: { item: T; error: string }[];
}

/**
 * Registry capabilities - what operations are supported
 */
export interface RegistryCapabilities {
  /** Can search for packages */
  canSearch: boolean;

  /** Can create deny policies */
  canCreateDenyPolicy: boolean;

  /** Can quarantine packages */
  canQuarantine: boolean;

  /** Can delete packages */
  canDelete: boolean;

  /** Can list existing deny policies */
  canListDenyPolicies: boolean;

  /** Supports hash-based queries */
  supportsHashQuery: boolean;

  /** Supports version range queries */
  supportsRangeQuery: boolean;

  /** Supported ecosystems */
  supportedEcosystems: Ecosystem[];
}

/**
 * Generic registry client interface
 * Implement this for each registry type (Cloudsmith, Artifactory, Nexus, etc.)
 */
export interface RegistryClient {
  /** Registry name for identification */
  readonly name: string;

  /** Get registry capabilities */
  getCapabilities(): RegistryCapabilities;

  /** Search for packages matching criteria */
  searchPackages(params: SearchPackagesParams): Promise<RegistryPackage[]>;

  /** Create a deny/block policy */
  createDenyPolicy(params: CreateDenyPolicyParams): Promise<RegistryDenyPolicy>;

  /** List existing deny policies */
  listDenyPolicies?(params: {
    organisation?: string;
    repository?: string;
  }): Promise<RegistryDenyPolicy[]>;

  /** Quarantine a specific package */
  quarantinePackage?(params: QuarantinePackageParams): Promise<void>;

  /** Delete/remove a specific package */
  deletePackage?(params: DeletePackageParams): Promise<void>;

  /** Validate connection and permissions */
  validateConnection?(): Promise<{ valid: boolean; message: string }>;
}

/**
 * Factory type for creating registry clients
 */
export type RegistryClientFactory = (config: Record<string, unknown>) => RegistryClient;

/**
 * Registry client registry (for multi-registry support)
 */
export interface RegistryClientRegistry {
  register(name: string, factory: RegistryClientFactory): void;
  get(name: string, config: Record<string, unknown>): RegistryClient;
  list(): string[];
}
