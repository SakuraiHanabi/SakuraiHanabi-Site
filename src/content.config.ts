import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    category: z.enum(['星际拓荒', '前端工程', '随笔手记', '空间设计']),
    planet: z
      .enum([
        'Timber Hearth',
        'Brittle Hollow',
        "Giant's Deep",
        'Hourglass Twins',
        'Quantum Moon',
        'Dark Bramble',
      ])
      .optional(),
    frequency: z
      .enum([
        'Outer Wilds Ventures',
        'Quantum Fluctuations',
        'Nomai Architecture',
        'Hearthian Craft',
      ])
      .optional(),
    coverImage: z.string().optional(),
    featured: z.boolean().default(false),
    connections: z.array(z.string()).default([]),
    coordinates: z.string().optional(),
  }),
});

export const collections = { blog };
