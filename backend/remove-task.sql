-- 删除重复的"链上交互"任务
DELETE FROM TaskCompletion WHERE taskId = 4;
DELETE FROM Task WHERE id = 4;
