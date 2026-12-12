# Notionic

Notionic is a static blog that updates in real time, synchronizing changes to Notion pages without rebuilding the deployment.

![Notionic](./banner.png)

## Demo

- Notionic: [https://notionic.vercel.app](https://notionic.vercel.app)
- My Blog: [https://zuolan.me](https://zuolan.me)

## Features

- Incremental static regeneration
- Outline
- Theme switch
- Multi-language
- Native style comments
- Loading and transition animation
- Block page support
- SEO and Open Graph optimization
- Newsletter support
- Contact Form
- Telegram bot integration

## Quick Start

- Duplicate [Notionic template](https://izuolan.notion.site/87d5fa7c98e04cb79ef55f60989dc765), and share it to the public
- [Fork](https://github.com/izuolan/notionic/fork) this project
- **Customize `blog.config.js` file**
- _(Optional)_ Replace `favicon.svg/png/ico` in `public` folder with your own
- Modify `lib/lang.js` with your self introduction
- Deploy on [Vercel](https://vercel.com), set following environment variables：
  - `NOTION_PAGE_ID` (Required): The ID of the Notion page you previously shared to the web, usually has 32 digits after your workspace address
  - eg: `https://your-username.notion.site/<NOTION_PAGE_ID>?v=<view_id>`

More details about Notionic deployment:

- [English](https://zuolan.me/en/notionic_en)
- [中文](https://zuolan.me/notionic)

## Reference & License

- [Notion-X](https://github.com/NotionX/react-notion-x)
- [Nobelium](https://github.com/craigary/nobelium)
- [NotionNext](https://github.com/tangly1024/NotionNext)

The MIT License.

## Local checks and optional integrations

Run `npm test` with Node.js 22 or newer. The test suite uses synthetic Notion records and mocked HTTP responses. It runs without a local Notion database or a Telegram bot.

- The contact form uses the server environment variables `TELEGRAM_TOKEN` and `TELEGRAM_CHAT_ID`. Leave both unset to disable delivery. Keep them out of client configuration. The contact field accepts an email address or another reply address.
- Use a single `Published` value in the `status` column (Select or Status). A second state such as `Draft` keeps the row private. Any `Hidden` type is excluded from ordinary listings.
- The blog follows the configured database's collection pointer. Only `title`, `slug`, `summary`, `status`, `type`, `tags` and `date` are read from its columns. Page IDs always come from Notion. Article bodies and their linked content are still public, so keep private notes out of the body.
- Publication uses the Notion start date, start time and IANA time zone, or the explicit offset in an ISO timestamp. A missing time means midnight. A missing zone means UTC. Invalid dates and nonexistent local times stay unpublished. Missing articles return a 404 eligible for regeneration after 60 seconds. A temporary content outage aborts regeneration so Next.js can keep the last successful page.
- Set `NOTION_SPACES_ID` to a comma-separated list of allowed workspace IDs to restrict subpages. A subpage must lead back to a published article in the Notion database. Pages with missing ancestry are withheld.
- Craft notes use public `https://www.craft.do/s/…` links and the two configuration tables. The API routes serve public shares and Craft JavaScript bundles only. Redirects and mismatched response types fail closed.
- Optional previews are limited to HTTPS image hosts listed in `lib/notion/imageSource.js`, a 5 MiB download and 40 million pixels. Other sources render without previews.
