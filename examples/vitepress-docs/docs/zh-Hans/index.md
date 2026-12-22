---
layout: home
title: VitePress + ai-i18n-tools
description: 最小化演示，将英文文档翻译为 pt-BR 和 zh-Hans，并使用 docsOutput.style VitePress。
---



# VitePress + ai-i18n-tools

此示例展示了 **`vitepress`** 输出预设：英文源页面位于 `docs/`，翻译后的副本被写入 `docs/pt-BR/` 和 `docs/zh-Hans/`。

## 您将看到的内容

- `init -t ui-vitepress` 样式的配置，包含 `docsOutput.style: "VitePress"`
- 仅限两个目标语言区域（`pt-BR`，`zh-Hans`），以实现快速、可读的演示
- 已提交的翻译，因此 `pnpm run docs:dev` 无需 API 密钥即可工作

## 下一步

阅读[入门指南](./guide/getting-started.md)并与[主文档网站](https://wsj-br.github.io/ai-i18n-tools/guide/integrations/VitePress/)上的完整说明进行比较。
