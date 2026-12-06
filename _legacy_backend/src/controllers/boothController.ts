import { Request, Response } from 'express';
import prisma from '../prisma';
import { notifyBoothCreated, notifyBoothUpdate, notifyBoothDeleted } from '../socket';

export const getAllBooths = async (req: Request, res: Response) => {
  try {
    const booths = await prisma.booth.findMany({
      orderBy: { name: 'asc' },
    });
    return res.json(booths);
  } catch (error) {
    console.error('Get all booths error:', error);
    return res.status(500).json({ error: 'Failed to fetch booths' });
  }
};

export const getBoothById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const booth = await prisma.booth.findUnique({ where: { id } });

    if (!booth) {
      return res.status(404).json({ error: 'Booth not found' });
    }

    return res.json(booth);
  } catch (error) {
    console.error('Get booth error:', error);
    return res.status(500).json({ error: 'Failed to fetch booth details' });
  }
};

export const createBooth = async (req: Request, res: Response) => {
  try {
    const { name, x, y, width, height, rotation, price, category } = req.body;

    if (!name || x === undefined || y === undefined) {
      return res.status(400).json({ error: 'Name, x, and y coordinates are required' });
    }

    const booth = await prisma.booth.create({
      data: {
        name,
        x: parseFloat(x),
        y: parseFloat(y),
        width: width ? parseFloat(width) : 100,
        height: height ? parseFloat(height) : 80,
        rotation: rotation ? parseFloat(rotation) : 0,
        price: price ? parseFloat(price) : 0,
        category: category || 'Standard',
        status: 'available',
      },
    });

    notifyBoothCreated(booth);

    return res.status(201).json(booth);
  } catch (error) {
    console.error('Create booth error:', error);
    return res.status(500).json({ error: 'Failed to create booth' });
  }
};

export const updateBooth = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Filter properties to prevent unmapped schema overrides
    const fieldsToUpdate: any = {};
    const allowedFields = ['name', 'x', 'y', 'width', 'height', 'rotation', 'price', 'status', 'category', 'ownerId', 'ownerName'];

    allowedFields.forEach((field) => {
      if (updateData[field] !== undefined) {
        if (['x', 'y', 'width', 'height', 'rotation', 'price'].includes(field)) {
          fieldsToUpdate[field] = parseFloat(updateData[field]);
        } else {
          fieldsToUpdate[field] = updateData[field];
        }
      }
    });

    const existingBooth = await prisma.booth.findUnique({ where: { id } });
    if (!existingBooth) {
      return res.status(404).json({ error: 'Booth not found' });
    }

    const updatedBooth = await prisma.booth.update({
      where: { id },
      data: fieldsToUpdate,
    });

    notifyBoothUpdate(updatedBooth);

    return res.json(updatedBooth);
  } catch (error) {
    console.error('Update booth error:', error);
    return res.status(500).json({ error: 'Failed to update booth' });
  }
};

export const deleteBooth = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const existingBooth = await prisma.booth.findUnique({ where: { id } });
    if (!existingBooth) {
      return res.status(404).json({ error: 'Booth not found' });
    }

    await prisma.booth.delete({ where: { id } });

    notifyBoothDeleted(id);

    return res.json({ success: true, message: 'Booth successfully deleted' });
  } catch (error) {
    console.error('Delete booth error:', error);
    return res.status(500).json({ error: 'Failed to delete booth' });
  }
};

// Batch update booth shapes/coordinates (Admin save layout)
export const saveLayout = async (req: Request, res: Response) => {
  try {
    const { booths } = req.body; // Expecting Array<{ id, x, y, width, height, rotation }>

    if (!Array.isArray(booths)) {
      return res.status(400).json({ error: 'Payload must contain a booths array' });
    }

    // Run updates concurrently inside a database transaction for scalability
    const updatedBooths = await prisma.$transaction(
      booths.map((b: any) =>
        prisma.booth.update({
          where: { id: b.id },
          data: {
            x: parseFloat(b.x),
            y: parseFloat(b.y),
            width: parseFloat(b.width),
            height: parseFloat(b.height),
            rotation: parseFloat(b.rotation),
          },
        })
      )
    );

    // Broadcast update events to all browsers
    updatedBooths.forEach((booth) => {
      notifyBoothUpdate(booth);
    });

    return res.json({ success: true, message: 'Layout successfully saved', updatedCount: updatedBooths.length });
  } catch (error) {
    console.error('Save layout error:', error);
    return res.status(500).json({ error: 'Failed to save layout adjustments' });
  }
};
