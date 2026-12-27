import sharp from "sharp";
import { stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

// Locate the original image directory
const imageDirectory = fileURLToPath(new URL("../src/img/", import.meta.url));

// Convert bytes to kibibytes
function formatSize(bytes) {
  return `${(bytes / 1024).toFixed(2)} KiB`;
}

// Calculate the percentage of saved space
function calculateSavings(originalSize, optimizedSize) {
  return (((originalSize - optimizedSize) / originalSize) * 100).toFixed(2);
}

// Optimize the technology hero image
async function optimizeChip() {
  const input = join(imageDirectory, "tongue-chip.png");
  const output = join(imageDirectory, "tongue-chip.webp");

  const original = await stat(input);

  const optimized = await sharp(input)
    .webp({
      quality: 85,
      effort: 6,
    })
    .toFile(output);

  return {
    name: "tongue-chip.webp",
    originalSize: original.size,
    optimizedSize: optimized.size,
    width: optimized.width,
    height: optimized.height,
  };
}

// Resize the logo and preserve its transparency
async function optimizeLogo() {
  const input = join(imageDirectory, "tongue-logo.png");
  const output = join(imageDirectory, "tongue-logo.webp");

  const original = await stat(input);

  const optimized = await sharp(input)
    .resize({
      width: 1020,
      withoutEnlargement: true,
    })
    .webp({
      lossless: true,
      effort: 6,
    })
    .toFile(output);

  const metadata = await sharp(output).metadata();

  if (!metadata.hasAlpha) {
    throw new Error("The optimized logo has lost its alpha channel.");
  }

  return {
    name: "tongue-logo.webp",
    originalSize: original.size,
    optimizedSize: optimized.size,
    width: optimized.width,
    height: optimized.height,
  };
}

// Display the optimization results
function displayResults(images) {
  const results = images.map((image) => ({
    Image: image.name,
    Dimensions: `${image.width} x ${image.height}`,
    Original: formatSize(image.originalSize),
    Optimized: formatSize(image.optimizedSize),
    Savings: `${calculateSavings(image.originalSize, image.optimizedSize)}%`,
  }));

  console.table(results);

  const totalOriginal = images.reduce(
    (total, image) => total + image.originalSize,
    0,
  );

  const totalOptimized = images.reduce(
    (total, image) => total + image.optimizedSize,
    0,
  );

  console.log(`Original size: ${formatSize(totalOriginal)}`);

  console.log(`Optimized size: ${formatSize(totalOptimized)}`);

  console.log(
    `Total savings: ${calculateSavings(totalOriginal, totalOptimized)}%`,
  );
}

// Run both optimization tasks
async function optimizeImages() {
  console.log("Optimizing project images...");

  const images = await Promise.all([optimizeChip(), optimizeLogo()]);

  displayResults(images);

  console.log("Image optimization completed successfully.");
}

// Run the script and handle unexpected errors
try {
  await optimizeImages();
} catch (error) {
  console.error("Image optimization failed:", error);
  process.exitCode = 1;
}
