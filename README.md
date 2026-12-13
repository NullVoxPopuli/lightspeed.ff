# lightspeed.ff

[lightspeed.nvim](https://github.com/ggandor/lightspeed.nvim), but for FireFox

FireFox addon: [Install here](https://addons.mozilla.org/en-US/firefox/addon/lightspeed-ff/)

## Keys

| Key   | Action                                                 |
| ----- | ------------------------------------------------------ |
| `f`   | Label every interactable element; type a label to jump |
| `gg`  | Top of page                                            |
| `G`   | Bottom of page                                         |
| `Esc` | Leave jump mode                                        |
| `⌫`   | Un-type a label character                              |

Keys are ignored while typing in a text field.

## Development

Load `src` as a temporary add-on in `about:debugging`.

```bash
pnpm install
pnpm exec playwright install firefox
```

Tests drive the content script in Firefox through Playwright:

```bash
pnpm test
```

The benchmark times hint mode on synthetic pages of several sizes:

```bash
pnpm bench                          # all scenarios
pnpm bench --filter dense           # scenarios whose name contains "dense"
pnpm bench --out before.json        # save the results
pnpm bench --compare before.json    # show the change against saved results
```

Compare results from the same machine only.
