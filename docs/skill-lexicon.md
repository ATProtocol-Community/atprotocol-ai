---
description: For builders: how the ai.atprotocol.skill lexicon lets you publish an Agent Skill from your own atproto account, and what to check before installing one.
label: Published · December 31, 2026
---

# Agent Skills on atproto

Say you’ve taught an agent how to turn a CSV export into a usage report. How do you share that skill with someone who uses a different app?

The `ai.atprotocol.skill` lexicon lets you publish a skill from your own atproto account. Another app can use the skill’s address to find the instructions and supporting files.

[View on Lexicon Garden](https://lexicon.garden/lexicon/did:plc:xm4ixd3lx5ektrnpeubmze74/ai.atprotocol.skill) · [Schema JSON](/ai.atprotocol.skill.json)

[Example record](#record) · [Fields](#fields) · [Publishing](#publish) · [Installation](#install) · [Updates](#updates)

## One skill, one record {#record}

An [Agent Skill](https://agentskills.io/specification) is a folder with a `SKILL.md` file and any scripts, references, or assets it needs. In this example, the author’s personal data server (PDS) stores two files as blobs. The record lists their paths and points to each blob.

The skill name doubles as its record key. Replace `<did>` with the author’s decentralized identifier to form the address.

```
at://<did>/ai.atprotocol.skill/usage-report
```

```json View the example JSON
{
  "$type": "ai.atprotocol.skill",
  "name": "usage-report",
  "title": "Usage Report",
  "description": "Summarizes product usage from a CSV export. Use when someone asks for a usage report.",
  "license": "MIT",
  "resources": {
    "$type": "ai.atprotocol.skill#files",
    "files": [
      {
        "path": "SKILL.md",
        "contentType": "text/markdown",
        "src": {
          "$type": "blob",
          "ref": { "$link": "bafkreifbhjkn5fzwsernqlptvivn5pqsaqzdu2yndekczdfuhnhnxcodyi" },
          "mimeType": "text/markdown",
          "size": 221
        }
      },
      {
        "path": "scripts/summarize.sh",
        "contentType": "application/x-sh",
        "src": {
          "$type": "blob",
          "ref": { "$link": "bafkreifhw3toznqsfavnihjjdhnz6eleqmt2zfzwudquxwdzhrpgdgnbuq" },
          "mimeType": "application/x-sh",
          "size": 21
        }
      }
    ]
  },
  "createdAt": "2026-12-31T21:58:05.440Z"
}
```

## Record fields {#fields}

| Field | Type | Required | What goes in it |
| --- | --- | --- | --- |
| `name` | string, 1 to 64 bytes | Yes | The skill’s name. Must match the record key and the `name` in `SKILL.md`. |
| `description` | string, 1–10,240 bytes, up to 1,024 graphemes | Yes | What the skill does and when to use it. Copy it from `SKILL.md`. |
| `resources` | open union | Yes | The skill’s files. Today the only type is `#files`. |
| `createdAt` | datetime | Yes | When the skill was first published. |
| `title` | string, up to 1,000 bytes and 100 graphemes | No | A display name for people, such as “Usage Report”. |
| `facets` | array of `app.bsky.richtext.facet` | No | Tags, mentions and links in the description. |
| `license` | string, up to 256 bytes | No | An SPDX identifier, such as `MIT`. |
| `updatedAt` | datetime | No | When the skill was last changed. |

### File entries

The `ai.atprotocol.skill#files` resource contains a required `files` array with at least one item. Each entry describes one file.

| Field | Type | Required | What goes in it |
| --- | --- | --- | --- |
| `path` | string, 1–512 bytes | Yes | Path from the skill’s root, such as `scripts/run.sh`. No leading slash and no `..`. |
| `src` | blob, any type | Yes | The file’s contents. |
| `contentType` | string, up to 128 bytes | No | The file’s MIME type, such as `text/markdown`. |

## Publish a skill {#publish}

Use lowercase letters, numbers and single hyphens between words. Match the record key to the name in `SKILL.md` and copy its description.

**Published files are public.** Review the folder, including hidden files, and remove secrets and private material. Upload each intended file with `com.atproto.repo.uploadBlob`, and use the blob object your PDS returns as that file’s `src`. Then write one record with `com.atproto.repo.putRecord`.

## Read and install a skill {#install}

Resolve the author’s DID to find their PDS. Use `com.atproto.repo.getRecord` with the DID, collection and record key. To browse the author’s skills, use `com.atproto.repo.listRecords` with the same collection.

Check the record before downloading the files. Fetch raw bytes with `com.atproto.sync.getBlob`, enforce a size limit as bytes arrive, and verify each file’s size and content identifier (CID) before writing anything. If a server downloads the files, block requests to private network addresses.

| Check | Why |
| --- | --- |
| `resources.$type` is one you support | The union is open, so records may use types added later. Skip the ones you don’t know. |
| One file has the path `SKILL.md` | The lexicon can’t require a specific path. |
| Paths are unique, ignoring case | Two files at one path would overwrite each other. |
| Paths stay inside the skill’s folder | Refuse `..`, absolute paths, backslashes, drive letters and control characters. Any of these could write outside the folder. |
| `name` matches the record key | The lexicon describes this rule but can’t enforce it. |
| `name` uses only lowercase letters, numbers and single hyphens | It becomes a folder name, and record keys allow other characters. |
| Total size and number of files are under your limits | The lexicon sets no maximum, and PDS upload limits differ. |
| The record matches its CID, worked out from the record’s contents | The CID a server reports doesn’t prove the record is unchanged. |
| Each file matches its CID | This confirms the file is the one the record points to. |

Download into a new temporary folder and move it into place once every check passes. Name the installed folder after the skill. Ask before replacing a skill that’s already installed. Don’t run anything during installation, and ask before a script runs for the first time.

Show the person installing the skill every file, plus the author’s handle and DID. A display name can be copied. Matching CIDs confirm that the files and record haven’t changed. They don’t mean the skill is safe. The person still needs to decide whether to trust what the skill asks their agent to do.

## Review updates {#updates}

Publishing under the same name keeps the address. Preserve `createdAt` and set `updatedAt`. Save the installed record’s CID so you can detect changes and ask before applying them. Renaming a skill creates a separate record.

The lexicon has no version field. Authors can include a version in the `metadata` section of `SKILL.md`.

Adapted from Brittany Ellich’s guide. See the AT Protocol specifications for [blobs](https://atproto.com/specs/blob), [lexicons](https://atproto.com/specs/lexicon) and [record keys](https://atproto.com/specs/record-key).
