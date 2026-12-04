import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function slugify(input) {
  return String(input)
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 20) || "user";
}

async function ensureUsernames() {
  const users = await prisma.user.findMany({
    where: { OR: [{ username: null }, { username: "" }] },
    select: { id: true, name: true, email: true },
  });
  for (const user of users) {
    const base = slugify(user.name) || slugify(user.email.split("@")[0]);
    let username = base;
    let i = 1;
    while (
      await prisma.user.findFirst({
        where: { username, NOT: { id: user.id } },
      })
    ) {
      username = `${base}${++i}`.slice(0, 24);
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { username },
    });
    console.log(`username: ${user.email} -> ${username}`);
  }
}

async function ensureTopics() {
  const defaults = [
    {
      name: "Şarj",
      slug: "sarj",
      description: "Şarj istasyonları, fiyatlar ve deneyimler",
    },
    {
      name: "Araçlar",
      slug: "araclar",
      description: "Elektrikli araç modelleri ve incelemeler",
    },
    {
      name: "Yolculuk",
      slug: "yolculuk",
      description: "Uzun yol, rota ve mola önerileri",
    },
    {
      name: "Teknoloji",
      slug: "teknoloji",
      description: "Batarya, yazılım ve EV ekosistemi",
    },
    {
      name: "Kampanyalar",
      slug: "kampanyalar",
      description: "İndirimler ve operatör kampanyaları",
    },
  ];
  for (const topic of defaults) {
    await prisma.topic.upsert({
      where: { slug: topic.slug },
      create: topic,
      update: {
        name: topic.name,
        description: topic.description,
      },
    });
  }
  console.log("topics ready");
}

async function main() {
  await ensureUsernames();
  await ensureTopics();
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
