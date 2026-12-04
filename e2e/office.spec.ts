import { expect, test } from "@playwright/test";

test.describe("Agent Office 3D E2E", () => {
  test("logs in, loads 3D office, customizes quality, creates task, and checks Cost Dashboard", async ({
    page,
  }) => {
    await page.goto("/");

    // 1. Login screen (pre-filled demo@agentoffice.vn)
    await expect(page.getByText("Văn phòng 3D nơi các AI agent làm việc cùng bạn.")).toBeVisible();
    await page.locator('form button[type="submit"]').click();

    // 2. 3D Office view + status bar
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.getByRole("status")).toContainText("AI Agents đang hoạt động");

    // 3. Office Customizer: switch 3D quality preset
    await page.getByRole("button", { name: "Tùy biến văn phòng" }).click();
    await page.getByRole("button", { name: "Trung bình" }).click();
    await page.getByRole("button", { name: "Đóng bảng tùy biến" }).click();

    // 4. Create a new task
    await page.getByRole("button", { name: "Giao việc mới" }).click();
    const taskTitle = `Kiểm tra E2E ${Date.now()}`;
    await page.locator("#task-title").fill(taskTitle);
    await page.locator('form button[type="submit"]').click();

    // 5. Verify task appears in TaskBoard
    await page.getByRole("button", { name: "Bảng công việc" }).click();
    await expect(page.getByText(taskTitle)).toBeVisible();

    // 6. Verify Cost Dashboard renders task breakdown
    await page.getByRole("button", { name: "Chi phí" }).click();
    await expect(page.getByText("Bảng thống kê chi phí & Token")).toBeVisible();
    await expect(page.getByText(taskTitle)).toBeVisible();
  });
});
