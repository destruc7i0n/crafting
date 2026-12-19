# Crafting Generator

Generate JSON recipes for Minecraft Java and Bedrock with a drag and drop interface.

## Features

- Drag and drop recipe editor
  - Optimized for mobile devices
- Java (`1.12`+) and Bedrock support
- Crafting, furnace, stonecutter, and smithing recipe generation
- Custom items and tag editing
- Export as JSON, Java datapack, or Bedrock behavior pack

## Building

Install dependencies and build:

```sh
pnpm install
pnpm run build
```

You'll find the built assets in the `dist/` folder.

## Testing

Run tests:

```sh
pnpm run test
```

## Local datapack import

This local version adds a Java datapack importer to the generator. Start the development app with:

```sh
pnpm install
pnpm run dev
```

Open the local URL, choose a Java version, click **Import Datapack**, and select a datapack ZIP. Supported recipe files and item tags will replace the current editor content; after editing, use the existing datapack download button to export the result. Use **Download Images** to render every recipe preview into `recipe-images.zip` in one batch.

The importer supports shaped and shapeless crafting, smelting, blasting, smoking, campfire cooking, stonecutting, smithing, smithing transform, smithing trim, and crafting transmute recipes. Unsupported recipe types are reported as warnings.

## Contribute

Contributions are welcome.

## Acknowledgements

- [misode/mcmeta](https://github.com/misode/mcmeta) - processed vanilla data
- [GeyserMC/mappings](https://github.com/GeyserMC/mappings) - Java to Bedrock item mappings

## Licence

MIT
