# Scanner rule families as a manual checklist

Source: NVIDIA SkillSpector 2.13.9 (Apache-2.0, commit 7a9e5a5495a6), rule IDs from its README and analyzer sources, as summarised in extraction 05-nvidia_skillspector.md section 4.1. Use the IDs to label findings in a manual review even when the scanner is not run.

| Family | IDs and meaning |
|---|---|
| Prompt injection | P1 instruction override; P2 hidden instructions (HTML or reference-style comments, zero-width characters, base64 data URI); P3 exfil commands; P4 behaviour manipulation; P5 harmful content; P9 whitespace padding |
| System-prompt leakage | P6 direct; P7 indirect; P8 tool-based |
| Anti-refusal | AR1 to AR3 |
| Data exfiltration | E1 external transmission; E2 env harvesting; E3 filesystem enumeration; E4 context leakage; E5 cloud-storage exfil |
| Privilege escalation | PE1 excessive permissions; PE2 sudo or root; PE3 credential access; PE4 docker socket; PE5 privileged container or escape |
| Supply chain | SC1 unpinned; SC2 remote script fetch; SC3 obfuscation; SC4 known CVE; SC5 abandoned; SC6 typosquat; SC7 untrusted image; SC8 shipped bytecode; SC9 concealed executable; SC10 dependency source redirection |
| Agency, output, memory | EA1 to EA5 excessive agency; OH1 to OH3 output handling; MP1 to MP3 memory poisoning |
| Tool misuse | TM1 parameter abuse; TM2 chaining; TM3 unsafe defaults; TM4 privileged k8s workload |
| Rogue agent | RA1 self-modification; RA2 persistence |
| Trigger abuse | TR1 too broad; TR2 shadows a command; TR3 keyword bait |
| Behavioural code | AST1 to AST10 (exec, eval, `__import__`, subprocess, os.system, compile, dynamic getattr, dangerous chain, unsafe deserialisation); TT1 to TT6 taint; YR1 to YR4 signatures |
| MCP | LP1 to LP4 least privilege; TP1 to TP4 tool poisoning; RP1 unpinned MCP server; RP2 permission-expansion language; RP3 unpinned skill version |
| Agent snooping | AS1 agent config; AS2 MCP config; AS3 other skills |
| SSRF and deserialisation | SSRF1 cloud metadata; SSRF2 internal hosts; SSRF3 dynamic host; DS1 to DS4 (PHP, Ruby Marshal, Ruby YAML or Oj, node-serialize) |
| Bundled hooks | BH1 hooks on lifecycle events; BH2 hook sends sensitive content remotely (CRITICAL); BH3 broad permission surface; BH4 settings keys that run commands |
| Analysis evasion | AE1 referenced artefact not inspected; AE2 content or extension mismatch; AE3 NUL bytes; AE4 Unicode normalisation or mixed script; AE5 instruction file too long for semantic limits; AE6 inter-character separators; AE7 size limit |
| LLM semantic stage | SSD-1..4, SDI-1..4 (description versus behaviour, scope creep), SQP-1..3 |

YARA-style rule names worth mirroring as your own checks: credential exfiltration through a webhook, remote bootstrap execution, hidden prompt-injection instructions, MCP tool-poisoning metadata, destructive autonomous actions.

## Fixed stated limits (the scanner's own words, paraphrased)
Non-English text, image-based attacks, encrypted or binary code and runtime behaviour are not covered; its offline CVE list is small; "defence in depth, not a sandbox".
