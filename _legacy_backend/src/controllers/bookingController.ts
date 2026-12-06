import { Response } from 'express';
import prisma from '../prisma';
import { AuthRequest } from '../middleware/authMiddleware';
import { notifyBoothUpdate } from '../socket';

export const createBooking = async (req: AuthRequest, res: Response) => {
  try {
    const { boothId } = req.body;

    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized user credentials' });
    }

    if (!boothId) {
      return res.status(400).json({ error: 'boothId is required' });
    }

    const userId = req.user.id;

    // Fetch user details to cache the owner's name on the booth
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ error: 'User profile not found' });
    }

    // Execute within a transaction to guarantee atomic execution and prevent double booking
    const result = await prisma.$transaction(async (tx) => {
      // 1. Fetch booth and lock or verify status
      const booth = await tx.booth.findUnique({
        where: { id: boothId },
      });

      if (!booth) {
        throw new Error('Booth does not exist');
      }

      if (booth.status !== 'available') {
        throw new Error(`Booth is not available for booking (Current status: ${booth.status})`);
      }

      // 2. Create the booking entry
      const booking = await tx.booking.create({
        data: {
          boothId,
          userId,
          status: 'confirmed', // Confirmed booking
          price: booth.price,
        },
      });

      // 3. Update the booth status and cache owner info
      const updatedBooth = await tx.booth.update({
        where: { id: boothId },
        data: {
          status: 'booked',
          ownerId: userId,
          ownerName: user.name,
        },
      });

      return { booking, updatedBooth };
    });

    // Broadcast booth update via Socket.io
    notifyBoothUpdate(result.updatedBooth);

    return res.status(201).json({
      success: true,
      message: 'Booth booked successfully!',
      booking: result.booking,
    });
  } catch (error: any) {
    console.error('Create booking error:', error);
    return res.status(400).json({ error: error.message || 'Failed to complete booking transaction' });
  }
};

export const getMyBookings = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized user credentials' });
    }

    const bookings = await prisma.booking.findMany({
      where: { userId: req.user.id },
      include: {
        booth: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json(bookings);
  } catch (error) {
    console.error('Get my bookings error:', error);
    return res.status(500).json({ error: 'Failed to fetch personal bookings list' });
  }
};

export const getAllBookings = async (req: AuthRequest, res: Response) => {
  try {
    const bookings = await prisma.booking.findMany({
      include: {
        booth: true,
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json(bookings);
  } catch (error) {
    console.error('Get all bookings error:', error);
    return res.status(500).json({ error: 'Failed to fetch global bookings list' });
  }
};

export const cancelBooking = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized user credentials' });
    }

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { booth: true },
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking reservation not found' });
    }

    // Authorization check: User can only cancel their own bookings, unless they are an ADMIN
    if (booking.userId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'You are not authorized to cancel this booking' });
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Delete the booking log
      await tx.booking.delete({ where: { id } });

      // 2. Release the booth, reset owner info if it matches
      const booth = await tx.booth.findUnique({ where: { id: booking.boothId } });
      let updatedBooth = null;

      if (booth && booth.ownerId === booking.userId) {
        updatedBooth = await tx.booth.update({
          where: { id: booking.boothId },
          data: {
            status: 'available',
            ownerId: null,
            ownerName: null,
          },
        });
      }

      return updatedBooth;
    });

    // Broadcast booth update if it was updated
    if (result) {
      notifyBoothUpdate(result);
    }

    return res.json({ success: true, message: 'Booking canceled successfully, booth released.' });
  } catch (error) {
    console.error('Cancel booking error:', error);
    return res.status(500).json({ error: 'Failed to cancel booking' });
  }
};
