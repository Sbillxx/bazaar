import { NextResponse } from 'next/server';
import { getDb, queryOne } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { notifyBoothUpdate } from '@/lib/socket-server';
import { notifyTelegramBookingChange } from '@/lib/telegram-bot';
import { notifyWhatsappBookingChange } from '@/lib/whatsapp-bot';

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = verifyAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();

    const booking = await queryOne('SELECT * FROM bookings WHERE id = ?', [id]);
    if (!booking) {
      return NextResponse.json({ error: 'Booking tidak ditemukan' }, { status: 404 });
    }

    if (auth.role !== 'ADMIN' && booking.userId !== auth.id) {
      return NextResponse.json({ error: 'Tidak memiliki akses' }, { status: 403 });
    }

    const now = new Date();
    const pool = await getDb();
    const conn = await pool.getConnection();
    let resolvedStatus = booking.status;

    try {
      await conn.beginTransaction();

      if (auth.role === 'ADMIN') {
        const requestedStatus = body.status || booking.status;
        const dpAmount = body.dpAmount !== undefined ? parseFloat(body.dpAmount) || 0 : booking.dpAmount;
        let paidAmount = body.paidAmount !== undefined ? parseFloat(body.paidAmount) || 0 : booking.paidAmount;
        const refundAmount = body.refundAmount !== undefined ? parseFloat(body.refundAmount) || 0 : booking.refundAmount;
        const paymentMethod = body.paymentMethod !== undefined ? body.paymentMethod : booking.paymentMethod;
        const products = body.products !== undefined ? body.products : booking.products;
        const notes = body.notes !== undefined ? body.notes : booking.notes;

        if (requestedStatus === 'refund' || requestedStatus === 'cancelled') {
          resolvedStatus = requestedStatus;
        } else {
          if (requestedStatus === 'lunas' && paidAmount === 0) {
            paidAmount = booking.price;
          } else {
            paidAmount = Math.max(paidAmount, dpAmount);
          }

          if (booking.price > 0 && paidAmount > booking.price) {
            await conn.rollback();
            return NextResponse.json(
              {
                error: `Nominal pembayaran (Rp ${paidAmount.toLocaleString('id-ID')}) melebihi harga sewa (Rp ${Number(booking.price).toLocaleString('id-ID')})`,
              },
              { status: 400 }
            );
          }

          if (paidAmount >= booking.price && booking.price > 0) {
            resolvedStatus = 'lunas';
          } else if (paidAmount > 0) {
            resolvedStatus = 'dp';
          } else {
            resolvedStatus = 'pending';
          }
        }

        await conn.execute(
          `UPDATE bookings
           SET status = ?, dpAmount = ?, paidAmount = ?, refundAmount = ?, paymentMethod = ?, products = ?, notes = ?, updatedAt = ?
           WHERE id = ?`,
          [resolvedStatus, dpAmount, paidAmount, refundAmount, paymentMethod, products, notes, now, id]
        );

        let boothStatus = 'pending';
        let clearOwner = false;
        if (resolvedStatus === 'dp') boothStatus = 'dp';
        else if (resolvedStatus === 'lunas' || resolvedStatus === 'confirmed') boothStatus = 'lunas';
        else if (resolvedStatus === 'refund' || resolvedStatus === 'cancelled') {
          boothStatus = 'available';
          clearOwner = true;
        }

        if (clearOwner) {
          await conn.execute(
            `UPDATE booths SET status = 'available', ownerId = NULL, ownerName = NULL, updatedAt = ? WHERE id = ?`,
            [now, booking.boothId]
          );
        } else {
          await conn.execute(
            `UPDATE booths SET status = ?, updatedAt = ? WHERE id = ?`,
            [boothStatus, now, booking.boothId]
          );
        }
      } else {
        // Tenant can update their own products/notes on their booking
        const products = body.products !== undefined ? body.products : booking.products;
        const notes = body.notes !== undefined ? body.notes : booking.notes;
        await conn.execute(
          `UPDATE bookings SET products = ?, notes = ?, updatedAt = ? WHERE id = ?`,
          [products, notes, now, id]
        );
      }

      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    const updatedBooth = await queryOne('SELECT * FROM booths WHERE id = ?', [booking.boothId]);
    if (updatedBooth) {
      notifyBoothUpdate(updatedBooth);
    }

    if (auth.role === 'ADMIN' && resolvedStatus !== booking.status) {
      const tenant = await queryOne('SELECT name, standName FROM users WHERE id = ?', [booking.userId]);
      const standCode = updatedBooth?.name || booking.boothId;
      const standName = tenant?.standName || tenant?.name || 'Tenant';
      const ownerName = tenant?.name || 'Tenant';

      const wasReady = ['dp', 'lunas', 'confirmed'].includes(booking.status);
      const isNowReady = resolvedStatus === 'dp' || resolvedStatus === 'lunas';

      if (!wasReady && isNowReady) {
        notifyTelegramBookingChange({
          standCode,
          standName,
          ownerName,
          action: resolvedStatus as 'dp' | 'lunas',
        }).catch(console.error);
        notifyWhatsappBookingChange({
          standCode,
          standName,
          ownerName,
          action: resolvedStatus as 'dp' | 'lunas',
        }).catch(console.error);
      } else if (wasReady && !isNowReady) {
        notifyTelegramBookingChange({
          standCode,
          standName,
          ownerName,
          action: 'cancelled',
        }).catch(console.error);
        notifyWhatsappBookingChange({
          standCode,
          standName,
          ownerName,
          action: 'cancelled',
        }).catch(console.error);
      }
    }

    const updatedBooking = await queryOne('SELECT * FROM bookings WHERE id = ?', [id]);
    return NextResponse.json({ success: true, booking: updatedBooking });
  } catch (error: any) {
    console.error('Update booking error:', error);
    return NextResponse.json({ error: 'Gagal memperbarui data booking' }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = verifyAuth(req);
    if (!auth) {
      return NextResponse.json(
        { error: 'Unauthorized user credentials' },
        { status: 401 }
      );
    }

    const { id } = await params;
    const booking = await queryOne('SELECT * FROM bookings WHERE id = ?', [id]);
    if (!booking) {
      return NextResponse.json(
        { error: 'Booking reservation not found' },
        { status: 404 }
      );
    }

    if (booking.userId !== auth.id && auth.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'You are not authorized to cancel this booking' },
        { status: 403 }
      );
    }

    const pool = await getDb();
    const conn = await pool.getConnection();
    const now = new Date();

    try {
      await conn.beginTransaction();

      await conn.execute('DELETE FROM bookings WHERE id = ?', [id]);

      const [booths]: any = await conn.execute(
        'SELECT * FROM booths WHERE id = ?',
        [booking.boothId]
      );
      const booth = booths.length > 0 ? booths[0] : null;

      if (booth && booth.ownerId === booking.userId) {
        await conn.execute(
          `UPDATE booths
           SET status = 'available', ownerId = NULL, ownerName = NULL, updatedAt = ?
           WHERE id = ?`,
          [now, booking.boothId]
        );
      }

      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    const updatedBooth = await queryOne('SELECT * FROM booths WHERE id = ?', [booking.boothId]);
    if (updatedBooth) {
      notifyBoothUpdate(updatedBooth);
    }

    if (['dp', 'lunas', 'confirmed'].includes(booking.status)) {
      const tenant = await queryOne('SELECT name, standName FROM users WHERE id = ?', [booking.userId]);
      notifyTelegramBookingChange({
        standCode: updatedBooth?.name || booking.boothId,
        standName: tenant?.standName || tenant?.name || 'Tenant',
        ownerName: tenant?.name || 'Tenant',
        action: 'cancelled',
      }).catch(console.error);
      notifyWhatsappBookingChange({
        standCode: updatedBooth?.name || booking.boothId,
        standName: tenant?.standName || tenant?.name || 'Tenant',
        ownerName: tenant?.name || 'Tenant',
        action: 'cancelled',
      }).catch(console.error);
    }

    return NextResponse.json({
      success: true,
      message: 'Komitmen/booking dibatalkan, tenda kembali tersedia.',
    });
  } catch (error: any) {
    console.error('Cancel booking error:', error);
    return NextResponse.json(
      { error: 'Failed to cancel booking' },
      { status: 500 }
    );
  }
}
