# Supply Chain Blocker Skill — Blueprint

Here's a concrete script you can paste to Claude to get this built end-to-end.

## 1. High-level request

Start with something like this:

> I want you to implement a "supply-chain blocker" skill that my agents (or tools) can call. The skill's job is:
>
> 1. Given a structured description of a supply chain incident (packages + affected versions), and
> 2. Using the Cloudsmith MCP server for all registry operations,
>
> it should search for the affected packages in Cloudsmith and create Package Deny Policies that block those versions from being downloaded.
>
> Please:
>
> - Use TypeScript for the implementation.
> - Assume this code will live in its own small library/module.
> - Separate the "data model", "Cloudsmith client abstraction", and the main `applyIncidentToCloudsmith` orchestration function.
> - Also write a short markdown file that documents the skill (input, behavior, output) so I can wire it into a Copilot Agent later.

Then add the detailed spec below.

## 2. Data model for incidents

Define the incident schema in a file `incident-schema.ts`:

- `VersionSpecifier`:
  - `type: "exact"` with `versions: string[]` (e.g. `["0.69.4"]`), or
  - `type: "range"` with `expression: string` (e.g. `">=1.0.0,<1.0.5"` or `"<=1.2.3"`).

- `IncidentArtifact`:
  - `upstreamNamespace?: string` (e.g. `"aquasecurity"`)
  - `upstreamName: string` (e.g. `"trivy"`, `"trivy-action"`)
  - `ecosystem?: string` (e.g. `"github-release"`, `"github-actions"`)
  - `versionSpecifiers: VersionSpecifier[]`
  - `notes?: string`

- `IncidentSpec`:
  - `incidentId: string`
  - `summary: string`
  - `artifacts: IncidentArtifact[]`
  - `sources: string[]` (URLs of advisories / blog posts / discussions)

Don't put any logic here, just the types.

## 3. Cloudsmith MCP abstraction

Create `cloudsmith-client.ts` with an abstraction that represents the MCP-exposed Cloudsmith tools:

```typescript
export interface CloudsmithPackage {
  organisation: string;
  repository: string;
  name: string;
  version: string;
}

export interface CloudsmithDenyPolicy {
  id: string;
  name: string;
  organisation: string;
  repository: string;
  rule: string;
  enabled: boolean;
  description?: string;
}

export interface CloudsmithClient {
  searchPackages(params: {
    organisation: string;
    repository: string;
    query: string;
  }): Promise<CloudsmithPackage[]>;

  createDenyPolicy(params: {
    organisation: string;
    repository: string;
    name: string;
    rule: string;
    description?: string;
    enabled: boolean;
  }): Promise<CloudsmithDenyPolicy>;
}
```

For now, just define the interface. Don't hard-code MCP calls; I'll bind it later.

## 4. Mapping from upstream artifacts to Cloudsmith

In the main skill file, define a configuration type to map upstream names to Cloudsmith repos:

```typescript
export interface ArtifactMapping {
  upstreamNamespace?: string;
  upstreamName: string;      // "trivy", "trivy-action"
  organisation: string;      // Cloudsmith org
  repository: string;        // Cloudsmith repo
  packageName?: string;      // If package name in Cloudsmith differs from upstreamName
}
```

I'll populate instances of this myself when I use the skill.

## 5. Main skill: `applyIncidentToCloudsmith`

Implement a function `applyIncidentToCloudsmith` in `supply-chain-blocker-skill.ts` with this shape:

```typescript
import { IncidentSpec, IncidentArtifact, VersionSpecifier } from "./incident-schema";
import { CloudsmithClient, CloudsmithPackage, CloudsmithDenyPolicy } from "./cloudsmith-client";

export interface ApplyIncidentOptions {
  incident: IncidentSpec;
  cloudsmith: CloudsmithClient;
  mappings: ArtifactMapping[];
  dryRun?: boolean; // if true, only preview which packages would be affected
}

export interface ArtifactBlockResult {
  artifact: IncidentArtifact;
  mapping: ArtifactMapping | null;
  matchedPackages: CloudsmithPackage[];
  createdPolicies: CloudsmithDenyPolicy[];
  generatedRules: string[];    // Cloudsmith query strings
}

export interface ApplyIncidentResult {
  incidentId: string;
  summary: string;
  artifacts: ArtifactBlockResult[];
}

export async function applyIncidentToCloudsmith(
  options: ApplyIncidentOptions
): Promise<ApplyIncidentResult>;
```

### Behavior requirements

1. For each `IncidentArtifact`, find the best `ArtifactMapping`:
   - Match on `upstreamName` (case-insensitive).
   - If `upstreamNamespace` is present on both, they must match too.
   - If nothing matches, return an `ArtifactBlockResult` with `mapping: null` and empty arrays.

2. For mapped artifacts, convert their `versionSpecifiers` into Cloudsmith query rules:
   - For `type: "exact"` with versions `[v1, v2, ...]`, create one rule per version:
     - `name:<packageName> AND version:<v>`
     - `packageName` comes from `mapping.packageName || artifact.upstreamName`.
   - For `type: "range"`, assume the expression is already in a Cloudsmith-compatible form like:
     - `">=1.0.0,<1.0.5"` or `"<=1.2.3"`.
     - Turn it into a single rule string: `name:<packageName> AND version<expression>`
     - Keep this simple; I'll adapt expressions if needed.

3. For each generated rule:
   - Call `cloudsmith.searchPackages` with:
     - `organisation` and `repository` from `mapping`,
     - `query` set to the rule.
   - Append all returned packages to `matchedPackages`.

4. If `dryRun` is true:
   - Do not create any policies.
   - Still fill `generatedRules` and `matchedPackages`.

5. If `dryRun` is false:
   - For each rule, create a Package Deny Policy via `cloudsmith.createDenyPolicy`:
     - `name`: `Block <packageName> (<incident.incidentId>)`
     - `rule`: the rule string.
     - `enabled`: `true`.
     - `description`: a multi-line string:
       - First line: `incident.summary`
       - Second line: blank
       - Third line: `Auto-generated from incident: <incident.incidentId>`
       - If `incident.sources` is non-empty, add a "Sources:" section with each URL on its own `- <url>` line.
   - Collect all returned `CloudsmithDenyPolicy`s into `createdPolicies`.

6. Return an `ApplyIncidentResult` containing all the per-artifact results.

### Internal helpers

Also implement small internal helpers:

- `versionSpecifierToQueryFragment(spec: VersionSpecifier): string[]`
- `buildRulesForArtifact(artifact: IncidentArtifact, mapping: ArtifactMapping): string[]`
- `findMappingForArtifact(artifact: IncidentArtifact, mappings: ArtifactMapping[]): ArtifactMapping | null`

Make the code clean, readable, and fully typed.

## 6. Example usage helper

Add a small example file `example-usage.ts` that:

- Constructs an `IncidentSpec` for the Trivy incident:

```typescript
const incident: IncidentSpec = {
  incidentId: "trivy-teampcp-2026-03-19",
  summary: "TeamPCP compromise of Aqua Trivy binaries and GitHub Actions",
  artifacts: [
    {
      upstreamName: "trivy",
      upstreamNamespace: "aquasecurity",
      ecosystem: "github-release",
      versionSpecifiers: [{ type: "exact", versions: ["0.69.4"] }],
    },
    {
      upstreamName: "trivy-action",
      upstreamNamespace: "aquasecurity",
      ecosystem: "github-actions",
      versionSpecifiers: [
        { type: "range", expression: ">=0.0.1,<=0.34.2" },
      ],
    },
  ],
  sources: [
    "https://stepsecurity.io/blog/trivy-compromised-a-second-time---malicious-v0-69-4-release",
    "https://socket.dev/supply-chain-attacks/trivy-github-actions-compromise",
  ],
};
```

- Defines a `mappings` array with two entries (you can stub org/repo names; I'll adapt them).
- Creates a dummy `CloudsmithClient` implementation that just logs what it would do instead of calling MCP.
- Calls `applyIncidentToCloudsmith({ incident, cloudsmith, mappings, dryRun: true })` and prints the result.

This is just to help me see how to call the skill; it does not need to be production-ready.

## 7. Markdown docs for the skill

Finally, create a markdown file `SUPPLY_CHAIN_BLOCKER_SKILL.md` that:

- Explains the purpose in 2-3 sentences.
- Documents:
  - The `IncidentSpec` structure (briefly).
  - The `ApplyIncidentOptions` fields.
  - The shape of `ApplyIncidentResult`.
- Describes two modes:
  - `dryRun: true` — preview only (rules + matched packages).
  - `dryRun: false` — also create Cloudsmith Package Deny Policies.
- Includes a short "How to use with an agent" section:
  - "The agent should parse security advisories into an `IncidentSpec`, then call `applyIncidentToCloudsmith` using a `CloudsmithClient` bound to the Cloudsmith MCP server."

Make the markdown concise but clear enough that someone wiring a Copilot Agent or other LLM agent can understand when and how to call this skill.

---

You can paste all of the above to Claude and say: "Please implement all of this in one answer with separate code blocks per file."
