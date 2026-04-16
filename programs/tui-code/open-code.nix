{ pkgs, ... }:
{
  programs.opencode = {
    enable = true;
    enableMcpIntegration = true;

    settings = {
      provider = {
        cpa = {
          name = "CPA";
          npm = "@ai-sdk/openai-compatible";
          options = {
            baseURL = "http://127.0.0.1:8317/v1";
            apiKey = "{env:CPA_KEY}";
          };
          models = {
            "oai/gpt-5.3-codex" = {
              name = "GPT 5.3 Codex";
              variants = {
                medium = {
                  reasoningEffort = "medium";
                };

                high = {
                  reasoningEffort = "high";
                };

                xhigh = {
                  reasoningEffort = "xhigh";
                };
              };
            };
            "oai/gpt-5.4" = {
              name = "GPT 5.4";

              variants = {
                medium = {
                  reasoningEffort = "medium";
                };

                high = {
                  reasoningEffort = "high";
                };

                xhigh = {
                  reasoningEffort = "xhigh";
                };
              };
            };
          };
        };
      };

    };

    tui = {
      theme = "system";
    };
  };
}
