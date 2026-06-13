/**
 * @fileoverview Type Tiles - Prisma Database Seeder
 * Initializes database with demo data for development and testing
 */

import { PrismaClient, UserRole, DifficultyLevel, ContentCategory } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting database seeding...");

  try {
    // Clear existing data
    console.log("🗑️  Clearing existing data...");
    await prisma.settings_Data.deleteMany({});
    await prisma.classroom_Multiplayer_Data.deleteMany({});
    await prisma.performance_Data.deleteMany({});
    await prisma.game_Content_Data.deleteMany({});
    await prisma.user_Data.deleteMany({});

    // Create admin user
    console.log("👤 Creating admin user...");
    const admin = await prisma.user_Data.create({
      data: {
        username: "admin",
        email: "admin@typetiles.local",
        password: "hashedpassword123", // In production, use bcrypt
        role: UserRole.ADMIN,
      },
    });

    // Create teacher user
    console.log("👨‍🏫 Creating teacher user...");
    const teacher = await prisma.user_Data.create({
      data: {
        username: "teacher1",
        email: "teacher@typetiles.local",
        password: "hashedpassword123",
        role: UserRole.TEACHER,
      },
    });

    // Create student users
    console.log("👨‍🎓 Creating student users...");
    const students = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        prisma.user_Data.create({
          data: {
            username: `student${i + 1}`,
            email: `student${i + 1}@typetiles.local`,
            password: "hashedpassword123",
            role: UserRole.STUDENT,
          },
        })
      )
    );

    // Create game content
    console.log("📝 Creating game content...");

    const easyContent = [
      "the",
      "and",
      "to",
      "of",
      "in",
      "is",
      "it",
      "you",
    ];
    const normalContent = [
      "hello",
      "world",
      "typing",
      "practice",
      "keyboard",
      "accuracy",
      "speed",
      "learning",
    ];
    const hardContent = [
      "stenography",
      "technology",
      "performance",
      "optimization",
      "communication",
      "development",
    ];

    const gameContent = [];

    // Easy content
    for (const text of easyContent) {
      gameContent.push(
        await prisma.game_Content_Data.create({
          data: {
            updated_by_admin_id: admin.id,
            content_string: text,
            category_type: ContentCategory.STANDARD,
            difficulty_level: DifficultyLevel.EASY,
            score_threshold: 10,
            progress: 0,
            date_played: new Date(),
          },
        })
      );
    }

    // Normal content
    for (const text of normalContent) {
      gameContent.push(
        await prisma.game_Content_Data.create({
          data: {
            updated_by_admin_id: admin.id,
            content_string: text,
            category_type: ContentCategory.STANDARD,
            difficulty_level: DifficultyLevel.NORMAL,
            score_threshold: 25,
            progress: 0,
            date_played: new Date(),
          },
        })
      );
    }

    // Hard content
    for (const text of hardContent) {
      gameContent.push(
        await prisma.game_Content_Data.create({
          data: {
            updated_by_admin_id: admin.id,
            content_string: text,
            category_type: ContentCategory.STANDARD,
            difficulty_level: DifficultyLevel.HARD,
            score_threshold: 50,
            progress: 0,
            date_played: new Date(),
          },
        })
      );
    }

    // Shorthand content
    const shorthandContent = [
      { steno: "THE", alphanumeric: "the" },
      { steno: "AND", alphanumeric: "and" },
      { steno: "FOR", alphanumeric: "for" },
      { steno: "WITH", alphanumeric: "with" },
    ];

    for (const { steno } of shorthandContent) {
      gameContent.push(
        await prisma.game_Content_Data.create({
          data: {
            updated_by_admin_id: admin.id,
            content_string: steno,
            category_type: ContentCategory.SHORTHAND,
            difficulty_level: DifficultyLevel.NORMAL,
            score_threshold: 30,
            progress: 0,
            date_played: new Date(),
          },
        })
      );
    }

    // Create user settings
    console.log("⚙️  Creating user settings...");

    for (const user of [admin, teacher, ...students]) {
      await prisma.settings_Data.create({
        data: {
          user_id: user.id,
          display_name: user.username.charAt(0).toUpperCase() + user.username.slice(1),
          avatar: null,
          theme: "LIGHT",
          notifications: true,
          feedback_text: null,
          maintenance_audit_trail: null,
        },
      });
    }

    // Create sample performance records
    console.log("📊 Creating sample performance records...");

    for (const student of students) {
      for (let i = 0; i < 5; i++) {
        await prisma.performance_Data.create({
          data: {
            student_id: student.id,
            wpm: 45 + Math.random() * 35,
            accuracy: 85 + Math.random() * 15,
            error_rate: Math.floor(Math.random() * 15),
            highest_score: 150 + Math.floor(Math.random() * 350),
            games_mode_played: i % 2 === 0 ? "SOLO" : "MULTIPLAYER",
            date_recorded: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
          },
        });
      }
    }

    // Create sample multiplayer sessions
    console.log("🎮 Creating sample multiplayer sessions...");

    for (let i = 0; i < 3; i++) {
      const roomCode = `ROOM${String(i + 1).padStart(4, "0")}`;

      for (const student of students.slice(0, 3)) {
        await prisma.classroom_Multiplayer_Data.create({
          data: {
            room_code: roomCode,
            teacher_id: teacher.id,
            student_id: student.id,
            match_status: i === 0 ? "PENDING" : "COMPLETED",
            result:
              i === 0
                ? null
                : `${Math.floor(Math.random() * 500)} points`,
            date_created: new Date(Date.now() - (i + 1) * 60 * 60 * 1000),
          },
        });
      }
    }

    console.log("✅ Database seeding completed successfully!");
    console.log("\n📋 Created data:");
    console.log(`  - 1 Admin user: ${admin.username}`);
    console.log(`  - 1 Teacher user: ${teacher.username}`);
    console.log(`  - ${students.length} Student users`);
    console.log(`  - ${gameContent.length} Game content items`);
    console.log(`  - ${students.length * 5} Performance records`);
    console.log(`  - 3 Multiplayer sessions`);
  } catch (error) {
    console.error("❌ Error during seeding:", error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main();
