import prisma from '../src/lib/prisma';
import bcrypt from 'bcryptjs';

async function main() {
  console.log('Clearing database tables...');
  await prisma.booking.deleteMany({});
  await prisma.booth.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.eventLayout.deleteMany({});

  console.log('Seeding authentication accounts...');
  const adminPassword = await bcrypt.hash('admin123', 10);
  const userPassword = await bcrypt.hash('user123', 10);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@bazaar.com',
      password: adminPassword,
      name: 'Bazaar Executive Admin',
      role: 'ADMIN',
    },
  });

  const normalUser = await prisma.user.create({
    data: {
      email: 'user@bazaar.com',
      password: userPassword,
      name: 'John Doe Trader',
      role: 'USER',
    },
  });

  console.log('Seeding event background layout...');
  const layout = await prisma.eventLayout.create({
    data: {
      id: 'default',
      imageUrl: '', // Blank background to test coordinate placement, admin can upload images!
      imgWidth: 1200,
      imgHeight: 800,
    },
  });

  console.log('Seeding initial interactive event booths...');
  const sampleBooths = [
    {
      name: 'Booth A1',
      x: 150,
      y: 120,
      width: 110,
      height: 80,
      rotation: 0,
      price: 2500000,
      status: 'available',
      category: 'Food & Beverage',
    },
    {
      name: 'Booth A2',
      x: 290,
      y: 120,
      width: 110,
      height: 80,
      rotation: 0,
      price: 2500000,
      status: 'available',
      category: 'Food & Beverage',
    },
    {
      name: 'Booth B1',
      x: 150,
      y: 260,
      width: 120,
      height: 80,
      rotation: 15,
      price: 3500000,
      status: 'available',
      category: 'Fashion & Apparel',
    },
    {
      name: 'Booth B2',
      x: 300,
      y: 260,
      width: 120,
      height: 80,
      rotation: 15,
      price: 3500000,
      status: 'pending', // Yellow
      category: 'Fashion & Apparel',
    },
    {
      name: 'Booth C1 (VIP)',
      x: 520,
      y: 150,
      width: 160,
      height: 100,
      rotation: -30,
      price: 6000000,
      status: 'available',
      category: 'VIP Premium',
    },
    {
      name: 'Booth C2 (VIP)',
      x: 700,
      y: 250,
      width: 160,
      height: 100,
      rotation: -30,
      price: 6000000,
      status: 'booked', // Blue
      ownerId: normalUser.id,
      ownerName: normalUser.name,
      category: 'VIP Premium',
    },
    {
      name: 'Booth D1',
      x: 150,
      y: 450,
      width: 90,
      height: 70,
      rotation: 0,
      price: 1500000,
      status: 'disabled', // Grey
      category: 'Sponsor Spot',
    },
    {
      name: 'Booth D2',
      x: 270,
      y: 450,
      width: 90,
      height: 70,
      rotation: 0,
      price: 1500000,
      status: 'available',
      category: 'Sponsor Spot',
    },
    {
      name: 'Booth E1',
      x: 550,
      y: 480,
      width: 100,
      height: 100,
      rotation: 45,
      price: 4500000,
      status: 'sold', // Red
      ownerId: normalUser.id,
      ownerName: normalUser.name,
      category: 'Electronics',
    },
  ];

  for (const b of sampleBooths) {
    const createdBooth = await prisma.booth.create({ data: b });

    // If booth was pre-owned/booked, create a record log too
    if (b.status === 'booked' || b.status === 'sold') {
      await prisma.booking.create({
        data: {
          boothId: createdBooth.id,
          userId: normalUser.id,
          status: 'confirmed',
          price: b.price,
        },
      });
    }
  }

  console.log('Database seeded successfully!');
  console.log('=============================================');
  console.log('ADMIN LOGIN: email: admin@bazaar.com | pass: admin123');
  console.log('USER LOGIN:  email: user@bazaar.com  | pass: user123');
  console.log('=============================================');
}

main()
  .catch((e) => {
    console.error('Error seeding data:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
