import { Request, Response } from 'express';
import prisma from '../prisma';
import { notifyLayoutUpdated } from '../socket';
import path from 'path';

// Helper to get or create default layout
const getOrCreateDefaultLayout = async () => {
  let layout = await prisma.eventLayout.findUnique({ where: { id: 'default' } });
  if (!layout) {
    layout = await prisma.eventLayout.create({
      data: {
        id: 'default',
        imageUrl: '/uploads/default-blueprint.png',
        imgWidth: 1200,
        imgHeight: 800,
      },
    });
  }
  return layout;
};

export const getLayout = async (req: Request, res: Response) => {
  try {
    const layout = await getOrCreateDefaultLayout();
    return res.json(layout);
  } catch (error) {
    console.error('Get layout error:', error);
    return res.status(500).json({ error: 'Failed to fetch event layout' });
  }
};

export const updateLayout = async (req: Request, res: Response) => {
  try {
    const { imgWidth, imgHeight } = req.body;

    if (!imgWidth || !imgHeight) {
      return res.status(400).json({ error: 'imgWidth and imgHeight are required' });
    }

    const layout = await prisma.eventLayout.upsert({
      where: { id: 'default' },
      update: {
        imgWidth: parseFloat(imgWidth),
        imgHeight: parseFloat(imgHeight),
      },
      create: {
        id: 'default',
        imageUrl: '/uploads/default-blueprint.png',
        imgWidth: parseFloat(imgWidth),
        imgHeight: parseFloat(imgHeight),
      },
    });

    notifyLayoutUpdated(layout);

    return res.json(layout);
  } catch (error) {
    console.error('Update layout error:', error);
    return res.status(500).json({ error: 'Failed to update layout configurations' });
  }
};

export const uploadLayoutImage = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }

    // Relative web URL to file
    const imageUrl = `/uploads/${req.file.filename}`;

    const layout = await prisma.eventLayout.upsert({
      where: { id: 'default' },
      update: { imageUrl },
      create: {
        id: 'default',
        imageUrl,
        imgWidth: 1200,
        imgHeight: 800,
      },
    });

    notifyLayoutUpdated(layout);

    return res.json(layout);
  } catch (error) {
    console.error('Upload blueprint image error:', error);
    return res.status(500).json({ error: 'Failed to upload background blueprint' });
  }
};
