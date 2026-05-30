const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    // 先删除关联的完成记录
    await prisma.taskCompletion.deleteMany({
      where: { taskId: 4 }
    });
    console.log('Deleted completions for task 4');

    // 删除任务
    await prisma.task.delete({
      where: { id: 4 }
    });
    console.log('Deleted task 4');
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
