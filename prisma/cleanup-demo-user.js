try {
  require("dotenv").config({ override: true });
} catch {
  // Environment variables are provided directly by the container runtime.
}

const { PrismaClient } = require("../generated/prisma");

const demoEmail = "demo@kepuharjomarket.test";
const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: demoEmail },
    select: { id: true, authId: true, _count: { select: { orders: true } } },
  });

  if (!user) {
    console.log("Akun dummy sudah tidak ada.");
    return;
  }

  if (user._count.orders > 0) {
    throw new Error("Akun dummy masih memiliki pesanan; pembersihan dihentikan agar riwayat pesanan tetap aman.");
  }

  if (user.authId) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) throw new Error("Kredensial Supabase admin diperlukan untuk menghapus akun autentikasi dummy.");

    const response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/admin/users/${encodeURIComponent(user.authId)}`, {
      method: "DELETE",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    });
    if (!response.ok && response.status !== 404) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(`Akun autentikasi dummy gagal dihapus: ${payload.msg || payload.message || `HTTP ${response.status}`}`);
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.auditLog.deleteMany({ where: { userId: user.id } });
    await tx.user.delete({ where: { id: user.id } });
  });

  console.log("Akun dummy demo@kepuharjomarket.test berhasil dihapus.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Pembersihan akun dummy gagal.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
