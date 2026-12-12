# Government Document Layout

Turn the SiYuan editor page into an A4 Chinese official document sheet while you type. This only changes the page appearance and typography; it does not modify content and is not an export converter.

## Features

- **A4 sheet**: 210mm wide with official margins (top 37mm, bottom 35mm, left 28mm, right 26mm), white paper and shadow.
- **Title**: centered, 22pt XiaoBiaoSong (falls back to bold SimSun).
- **Body**: 16pt FangSong, 28pt line height, 2-character first-line indent, justified.
- **Headings**: h1 HeiTi, h2 KaiTi, h3+ bold body font.
- **Automatic detection**: heading text starting with 一、/（一）/1. gets the matching font; the first paragraph ending with a colon is treated as the recipient and set flush left; a trailing unit + date is right-aligned as the signature block.
- Sizes are based on the standard official size and scale with the page width.
- **Three size levels**: 100% / 125% / 150% (body about 26.7 / 33.3 / 40px); A4 and full width share the same sizes.
- Options for body font (FangSong/SimSun/KaiTi), paper (A4/full width), paper background (white/parchment), shadow and hiding the breadcrumb.
- Command **Toggle government document layout** turns it on and off.

## Usage

1. Enable the plugin, then run **Toggle government document layout** from the command palette, or turn on **Enable government document layout** in the plugin settings.
2. Type normally: the document title becomes the official title and paragraphs use the official typography.
3. Adjust font, size and paper in Settings → Marketplace → Downloaded → Plugins → Government Document Layout.

## Data

- Settings live in `data/storage/petal/gov-doc-layout/config.json`.
- The plugin only changes CSS presentation; it does not write block attributes or modify content.

## Limitations

- The SiYuan editor is not paginated: the sheet grows with content and has no fixed 297mm height or page numbers.
- The official header (issuing authority, document number, red separator) is not part of this plugin; type it in the body.
- Mobile frontends are not declared; disabled in the publish service.
