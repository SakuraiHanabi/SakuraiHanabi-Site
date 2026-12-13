// 图片优化工具：构建时自动把 JPG 转成 WebP，老浏览器回落到 JPG。
// 仓库里只放 JPG 原图，文章 frontmatter 照旧写字符串路径，部署时由 Astro + sharp 自动转格式。
import { getImage, type ImageMetadata } from 'astro:assets';

// 扫 src/assets/images/ 下的全部图片，构建时由 Vite 解析成带宽高信息的图片对象。
const imageModules = import.meta.glob<{ default: ImageMetadata }>(
  '../assets/images/*.{jpg,jpeg,png,webp}',
  { eager: true, import: 'default' }
);

// 按 frontmatter 里的字符串路径（/src/assets/images/xxx.jpg）取图片对象。
export function findImage(imagePath: string): ImageMetadata | undefined {
  const fileName = imagePath.split('/').pop();
  if (!fileName) return undefined;
  const entry = Object.entries(imageModules).find(([key]) => key.endsWith(`/${fileName}`));
  return entry?.[1];
}

// 构建时把一张图转成指定格式，返回优化后的地址（/_astro/xxx.webp 或 .jpg）。
export async function optimizedSrc(
  imagePath: string,
  format: 'webp' | 'jpg'
): Promise<string | undefined> {
  const image = findImage(imagePath);
  if (!image) return undefined;
  const optimized = await getImage({ src: image, format });
  return optimized.src;
}
