# Minik Transformer · Train a causal language model

[Open the English lab](https://navycoder70.github.io/minik-transformer/?lang=en) · [Türkçe](README.tr.md) · [Training mechanics](docs/architecture.md)

A small, inspectable version of the training loop behind autoregressive language models. The browser trains from random weights, displays validation loss against a bigram baseline and lets you inspect the next-token distribution and attention for any prompt. The lab runs entirely on your device.

![Model studio](docs/demo.png)

## Try a controlled experiment

1. Let the 300-step example finish. Type **the blue** and inspect the next token.
2. Increase temperature. Compare the distribution before sampling, then generate several completions.
3. Replace the corpus with 5–500 lines of short examples. Keep the split fixed and compare learning rates.
4. Download a JSON checkpoint and reopen it. The file contains vocabulary, weights and training statistics. Keep sensitive words out of the data.

## Release measurements

Default Turkish fixture with 100 synthetic lines, seed 7, learning rate 0.016, 300 updates and 1,808 trainable parameters. Validation loss started at 3.388 nats. The selected step 280 scored 0.799 versus 1.257 for the add-one bigram. Top-1 validation accuracy was 56.4%. The English fixture reached 0.523 at step 120. These are **validation** figures selected on the same split, not independent test results. Different vocabularies make cross-language perplexities unsuitable for comparing languages.

## Develop

Use Node 22 and npm. Run `npm ci`, then `npm run dev`. Use `npm test` for finite-difference gradient checks and reproducibility checks. Build with `npm run build` and run `npm run browser` with Chrome installed. The browser tests cover training, model export and import, the mobile layout and both languages. Set SHOTS=1 to regenerate the screenshot. The workflow deploys dist to GitHub Pages on main.

## Boundaries and references

This educational model has a five-token window, one attention head, no external weights and no chat tuning. It demonstrates causal attention and learning at tiny scale. It cannot answer arbitrary questions reliably.

The design follows the attention mechanism in [Vaswani et al.](https://arxiv.org/abs/1706.03762) and the [Hugging Face causal language modeling guide](https://huggingface.co/docs/transformers/tasks/language_modeling). See the [perplexity guide](https://huggingface.co/docs/transformers/perplexity) for interpretation. [MIT](LICENSE).
