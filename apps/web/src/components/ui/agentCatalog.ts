import type { AgentRole } from "@agent-office/protocol";

export interface AgentExampleTask {
  label: string;
  title: string;
  description: string;
  tokenBudget: number;
}

export interface AgentRoleCatalogItem {
  role: AgentRole;
  roleVi: string;
  tagline: string;
  strengths: readonly string[];
  capabilities: readonly string[];
  exampleTasks: readonly AgentExampleTask[];
}

export const AGENT_CATALOG: Record<AgentRole, AgentRoleCatalogItem> = {
  director: {
    role: "director",
    roleVi: "Chỉ đạo chiến lược",
    tagline:
      "Định hướng mục tiêu, nhận diện rủi ro lớn và chốt tiêu chuẩn chất lượng cho các dự án quan trọng.",
    strengths: [
      "Tóm tắt chiến lược & ưu tiên hành động ngắn gọn, đi thẳng trọng tâm",
      "Phát hiện rủi ro kinh doanh, chi phí hoặc điểm nghẽn trước khi triển khai",
      "Đưa ra tiêu chí nghiệm thu rõ ràng cho cả đội ngũ",
    ],
    capabilities: ["Đọc tài liệu Workspace", "Tư vấn chiến lược", "Nghiệm thu cấp cao"],
    exampleTasks: [
      {
        label: "Đánh giá rủi ro kế hoạch",
        title: "Đánh giá rủi ro kế hoạch kinh doanh",
        description:
          "Phân tích các rủi ro chính, điểm mù ngân sách và đề xuất 5 tiêu chí kiểm soát chất lượng cho kế hoạch mở rộng dịch vụ trong quý tới.",
        tokenBudget: 30_000,
      },
      {
        label: "Định hướng ra mắt sản phẩm",
        title: "Định hướng chiến lược ra mắt sản phẩm mới",
        description:
          "Đưa ra định hướng chiến lược, thông điệp cốt lõi và các mốc ưu tiên quan trọng nhất trong 30 ngày đầu ra mắt sản phẩm.",
        tokenBudget: 30_000,
      },
    ],
  },
  planner: {
    role: "planner",
    roleVi: "Lập kế hoạch & Điều phối",
    tagline:
      "Biến ý tưởng sơ khai thành lộ trình từng bước rõ ràng, dễ hiểu cho mọi lĩnh vực kinh doanh, marketing hay web.",
    strengths: [
      "Chia nhỏ yêu cầu phức tạp thành danh sách đầu việc cụ thể",
      "Tự điều chỉnh ngôn ngữ gần gũi theo ngành (không dùng thuật ngữ code thừa)",
      "Xác định nhanh các bước cần tra cứu, thực thi hay kiểm thử",
    ],
    capabilities: ["Lập lộ trình hành động", "Đọc & tìm kiếm tài liệu đính kèm"],
    exampleTasks: [
      {
        label: "Lập dàn ý chiến dịch",
        title: "Lập kế hoạch khai trương cửa hàng",
        description:
          "Xây dựng kế hoạch chi tiết trước, trong và sau ngày khai trương trong 4 tuần gồm danh mục việc cần làm và phân bổ ngân sách.",
        tokenBudget: 30_000,
      },
      {
        label: "Lộ trình nội dung 30 ngày",
        title: "Lên lịch đăng bài Facebook 30 ngày",
        description:
          "Lập dàn ý chủ đề bài viết theo tuần (kiến thức, review, ưu đãi, tương tác) cho fanpage dịch vụ chăm sóc sức khỏe.",
        tokenBudget: 30_000,
      },
    ],
  },
  research: {
    role: "research",
    roleVi: "Tra cứu & Tổng hợp",
    tagline:
      "Tìm kiếm thông tin thực tế mới nhất trên Internet và tổng hợp số liệu kèm nguồn dẫn rõ ràng.",
    strengths: [
      "Tra cứu giá cả, xu hướng thị trường, tin tức và đối thủ theo thời gian thực",
      "Tổng hợp bảng so sánh ngắn gọn kèm số liệu, ngày tháng và đường dẫn nguồn",
      "Tìm kiếm và trích lọc nhanh dữ liệu trong tài liệu bạn đã tải lên Workspace",
    ],
    capabilities: ["Tìm kiếm Web trực tiếp", "Tra cứu tài liệu nội bộ", "Tổng hợp nguồn dẫn"],
    exampleTasks: [
      {
        label: "Tra cứu xu hướng mới nhất",
        title: "Tra cứu xu hướng thị trường mới nhất",
        description:
          "Tìm kiếm và tổng hợp 5 xu hướng nổi bật nhất hiện nay trong ngành F&B tại Việt Nam kèm số liệu và nguồn tham khảo.",
        tokenBudget: 30_000,
      },
      {
        label: "So sánh giải pháp & giá",
        title: "So sánh chi phí các nền tảng bán hàng",
        description:
          "Tra cứu và lập bảng so sánh ưu/nhược điểm và mức giá hiện tại của các nền tảng tạo website bán hàng phổ biến.",
        tokenBudget: 30_000,
      },
    ],
  },
  coder: {
    role: "coder",
    roleVi: "Thực thi & Tạo sản phẩm",
    tagline:
      "Trực tiếp tạo ra thành phẩm hoàn chỉnh trong Workspace: trang web đẹp, báo cáo Markdown, kịch bản bán hàng hoặc mã nguồn.",
    strengths: [
      "Thiết kế trang web HTML/CSS/JS hiện đại, hiển thị đẹp trên cả máy tính và điện thoại",
      "Viết báo cáo kinh doanh, bài viết marketing, bảng giá chuẩn định dạng Word/PDF",
      "Chỉnh sửa trực tiếp trên các tệp có sẵn theo yêu cầu bổ sung",
    ],
    capabilities: ["Tạo & chỉnh sửa tệp", "Thiết kế Web / Tài liệu", "Chạy lệnh an toàn"],
    exampleTasks: [
      {
        label: "Tạo trang web giới thiệu",
        title: "Tạo trang web giới thiệu quán cà phê",
        description:
          "Tạo trang web giới thiệu quán cà phê phong cách ấm cúng gồm menu đồ uống, hình ảnh minh họa, nút đặt bàn và hiển thị đẹp trên điện thoại.",
        tokenBudget: 80_000,
      },
      {
        label: "Soạn báo cáo bán hàng",
        title: "Soạn kịch bản tư vấn & bảng giá dịch vụ",
        description:
          "Tạo tệp báo cáo Markdown trình bày bảng giá 3 gói dịch vụ, lời chào tư vấn và giải đáp 6 câu hỏi thường gặp của khách hàng.",
        tokenBudget: 40_000,
      },
    ],
  },
  reviewer: {
    role: "reviewer",
    roleVi: "Kiểm duyệt mã & sản phẩm",
    tagline:
      "Rà soát các thay đổi của Coder, kiểm tra lỗi cú pháp, tính đầy đủ và xác nhận sản phẩm build không lỗi.",
    strengths: [
      "Đối chiếu thành phẩm với yêu cầu ban đầu để phát hiện thiếu sót",
      "Kiểm tra lỗi cú pháp HTML/CSS/JS/TypeScript và tính toàn vẹn cấu trúc tệp",
      "Đưa ra nhận xét ngắn gọn, rõ ràng những điểm cần cải thiện",
    ],
    capabilities: ["Đọc & rà soát tệp", "Kiểm tra cú pháp & build", "Đánh giá độ đầy đủ"],
    exampleTasks: [
      {
        label: "Rà soát tệp trong Workspace",
        title: "Kiểm tra chất lượng tệp mới tạo",
        description:
          "Đọc và rà soát toàn bộ các tệp mới nhất trong Workspace, kiểm tra lỗi cú pháp, liên kết hỏng hoặc nội dung còn thiếu.",
        tokenBudget: 30_000,
      },
      {
        label: "Đánh giá độ hoàn chỉnh báo cáo",
        title: "Kiểm duyệt văn phong và bố cục tài liệu",
        description:
          "Đọc lại tài liệu trong Workspace, kiểm tra độ mạch lạc, lỗi chính tả và đề xuất chỉnh sửa để dễ hiểu hơn với khách hàng.",
        tokenBudget: 30_000,
      },
    ],
  },
  tester: {
    role: "tester",
    roleVi: "Kiểm thử UI & Chức năng trên Browser",
    tagline:
      "Đóng vai người dùng thật mở trang web trên trình duyệt (Desktop & Mobile) để kiểm tra giao diện và thao tác nút bấm.",
    strengths: [
      "Kiểm tra trang web có tải đủ CSS/hình ảnh và không bị vỡ hay tràn màn hình Mobile",
      "Bắt lỗi console/JS phát sinh thực tế khi tải trang hoặc khi thao tác",
      "Bấm thử nút, mở popup/modal, điền và gửi form như khách hàng thật (không đụng code)",
    ],
    capabilities: ["Kiểm thử trên trình duyệt thật", "Đo bố cục Desktop & Mobile", "Thử thao tác nút/form"],
    exampleTasks: [
      {
        label: "Kiểm thử web trong Workspace",
        title: "Kiểm thử giao diện & nút bấm trang web",
        description:
          "Mở trang web HTML hiện có trong Workspace trên cả Desktop và Mobile, kiểm tra lỗi hiển thị, lỗi console và thử bấm các nút/form chính.",
        tokenBudget: 40_000,
      },
      {
        label: "Kiểm tra hiển thị Mobile",
        title: "Kiểm thử tương thích điện thoại (390px)",
        description:
          "Kiểm tra trang web trên khung màn hình điện thoại xem có bị tràn ngang, che khuất chữ hoặc lỗi menu hay không.",
        tokenBudget: 30_000,
      },
    ],
  },
};
