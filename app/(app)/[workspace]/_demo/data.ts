import type { SystemStatus } from "@/components/ui";

export interface DemoWorkspace {
  slug: string;
  name: string;
}

export const DEMO_WORKSPACES: readonly DemoWorkspace[] = [
  { slug: "ecomdy-demo", name: "Ecomdy (demo)" },
  { slug: "nang-san-truong-studio", name: "Nắng Sân Trường Studio" },
];

export const DEMO_DEFAULT_WORKSPACE = "ecomdy-demo";

export const DEMO_PENDING_APPROVAL_COUNT = 1;

export function isDemoWorkspace(slug: string): boolean {
  return DEMO_WORKSPACES.some((item) => item.slug === slug);
}

export function getDemoWorkspace(slug: string): DemoWorkspace {
  return (
    DEMO_WORKSPACES.find((item) => item.slug === slug) ??
    DEMO_WORKSPACES.find((item) => item.slug === DEMO_DEFAULT_WORKSPACE) ??
    DEMO_WORKSPACES[0]
  );
}

export type CreateMode = "news" | "promo";

export type CustomerGroupStatus =
  | "Có gửi riêng"
  | "Có — giới thiệu GMV Max"
  | "Cần hỏi thêm";

export interface DemoCustomerGroupEvaluation {
  id: string;
  name: string;
  status: CustomerGroupStatus;
  tone: "ok" | "waiting";
  reason: string;
  expertReply?: string;
}

export interface DemoCreateFlow {
  workspaceName: string;
  defaultMode: CreateMode;
  sourcePlaceholder: string;
  defaultSourceValue: string;
  keyPoints: readonly string[];
  customerGroups: readonly DemoCustomerGroupEvaluation[];
}

export interface DemoApprovalPreview {
  channelKey: "facebook" | "instagram" | "direct";
  channelLabel: string;
  contentWithIssue: string;
  contentFixed: string;
}

export interface DemoApproval {
  workspaceName: string;
  postTitle: string;
  writerName: string;
  approverName: string;
  issueSummary: string;
  previews: readonly DemoApprovalPreview[];
}

export interface DemoScheduledPost {
  id: string;
  day: number;
  dateLabel: string;
  timeLabel: string;
  title: string;
  channels: string;
  status: SystemStatus;
  actorName?: string;
  scheduledAtLabel?: string;
}

export interface DemoSchedule {
  workspaceName: string;
  timezone: string;
  preferredHoursLabel: string;
  suggestedSlotLabel: string;
  monthLabel: string;
  daysInMonth: number;
  firstWeekdayOffset: number;
  posts: readonly DemoScheduledPost[];
}

export interface DemoChannelConnection {
  id: string;
  name: string;
  accountLabel: string;
  connected: boolean;
}

export interface DemoTeamMember {
  id: string;
  name: string;
  role: "Người viết" | "Người duyệt" | "Người góp ý chuyên môn";
  note: string;
}

export interface DemoCustomerGroupSetting {
  id: string;
  name: string;
  criteria: string;
}

export interface DemoSettings {
  workspaceName: string;
  addressing: string;
  writingRules: readonly string[];
  forbiddenWords: readonly string[];
  defaultCta: string;
  customerGroups: readonly DemoCustomerGroupSetting[];
  channels: readonly DemoChannelConnection[];
  members: readonly DemoTeamMember[];
}

export interface DemoMetricCard {
  id: string;
  label: string;
  value: string;
}

export interface DemoMetrics {
  workspaceName: string;
  cards: readonly DemoMetricCard[];
  posts: readonly never[];
}

const CREATE_FLOW_DATA: Record<string, DemoCreateFlow> = {
  "ecomdy-demo": {
    workspaceName: "Ecomdy (demo)",
    defaultMode: "news",
    sourcePlaceholder: "Dán link bài gốc hoặc nhập nội dung muốn thông báo",
    defaultSourceValue:
      "https://newsroom.tiktok.com/tiktok-is-building-for-the-future-with-smart-plus?lang=en",
    keyPoints: [
      "Smart+ tự động hóa quảng cáo hiệu suất ở khâu nhắm mục tiêu, đặt giá thầu và nội dung sáng tạo.",
      "Nhà quảng cáo đưa vào tài sản, ngân sách, mục tiêu; Smart+ tự tạo hoặc chọn mẫu phù hợp và tìm đúng đối tượng.",
      "Nhà quảng cáo dùng Smart+ Web Campaigns tối ưu theo giá trị ghi nhận ROAS cải thiện 52% (dữ liệu nội bộ 08–09/2024).",
      "Smart+ Web Campaigns giúp tăng truy cập và hành động mua hàng trên website.",
      "Smart+ Catalog Ads tự đề xuất sản phẩm phù hợp theo sở thích, ý định và hành động của người xem.",
      "Smart+ App Campaigns giúp tăng lượt cài đặt và chuyển đổi trong ứng dụng.",
      "Smart+ Lead Generation biến người xem quan tâm thành khách hàng tiềm năng giá trị cao.",
      "GMV Max tự động tạo bài quảng cáo TikTok Shop, giảm một nửa thời gian thiết lập; thử nghiệm ban đầu tăng GMV trung bình 30%.",
      "Công bố tại sự kiện Advertising Week ngày 07/10/2024.",
    ],
    customerGroups: [
      {
        id: "web-sellers",
        name: "Người bán có website riêng",
        status: "Có gửi riêng",
        tone: "ok",
        reason:
          "Phù hợp với Smart+ Web Campaigns giúp tăng truy cập và doanh số trên website.",
      },
      {
        id: "tiktok-shop",
        name: "Người bán TikTok Shop",
        status: "Có — giới thiệu GMV Max",
        tone: "ok",
        reason:
          "Nguồn giới thiệu GMV Max dành riêng cho TikTok Shop, không phải Smart+.",
      },
      {
        id: "game-app",
        name: "Nhà phát hành game và ứng dụng",
        status: "Có gửi riêng",
        tone: "ok",
        reason:
          "Phù hợp với Smart+ App Campaigns giúp tăng lượt cài đặt và chuyển đổi trong app.",
      },
      {
        id: "service-biz",
        name: "Doanh nghiệp dịch vụ",
        status: "Có gửi riêng",
        tone: "ok",
        reason:
          "Phù hợp với Smart+ Lead Generation giúp thu về khách hàng tiềm năng.",
      },
      {
        id: "agency-partners",
        name: "Agency đối tác",
        status: "Cần hỏi thêm",
        tone: "waiting",
        reason:
          "Nguồn chưa nêu rõ việc hỗ trợ agency triển khai Smart+ cho khách của họ.",
        expertReply:
          "Huy (Phụ trách hỗ trợ): Đội ngũ sẽ kiểm tra tài khoản từng khách trước khi hướng dẫn bật; trong tin nhắn chỉ mời khách liên hệ.",
      },
    ],
  },
  "nang-san-truong-studio": {
    workspaceName: "Nắng Sân Trường Studio",
    defaultMode: "promo",
    sourcePlaceholder: "Nhập nội dung ưu đãi, thời gian và điều kiện áp dụng",
    defaultSourceValue:
      "Mở lịch chụp kỷ yếu mùa 2027. Lớp đặt cọc từ 08/12/2026 đến 21/12/2026 được giảm 10% gói chụp concept lớp và tặng 1 video highlight 60 giây. Áp dụng cho lịch chụp từ 05/01/2027 đến 31/05/2027, lớp từ 25 bạn, không cộng dồn ưu đãi khác. Đăng ký bằng cách nhắn tin Page.",
    keyPoints: [
      "Mở lịch đặt cọc sớm cho mùa chụp kỷ yếu 2027 với chủ đề Giữ nắng sớm.",
      "Ưu đãi giảm 10% gói chụp concept lớp khi đặt cọc đúng thời gian quy định.",
      "Tặng kèm 1 video highlight 60 giây cho lớp đăng ký trong đợt ưu đãi.",
      "Thời gian đặt cọc nhận ưu đãi từ 08/12/2026 đến 21/12/2026.",
      "Lịch chụp áp dụng từ 05/01/2027 đến 31/05/2027 tại Đà Nẵng.",
      "Điều kiện áp dụng: lớp từ 25 bạn trở lên.",
      "Mỗi lớp nhận một ưu đãi và không cộng dồn với các ưu đãi khác.",
      "Cách đăng ký: nhắn tin Page, gửi tên lớp và ngày dự kiến chụp.",
      "Ảnh đăng bài sử dụng ảnh dọc đã che dấu hiệu nhận diện thương hiệu cũ.",
    ],
    customerGroups: [
      {
        id: "class-committee",
        name: "Ban cán sự lớp 12",
        status: "Có gửi riêng",
        tone: "ok",
        reason:
          "Nhóm trực tiếp giữ lịch chụp và gửi thông tin ưu đãi cho cả lớp.",
      },
      {
        id: "final-year-students",
        name: "Sinh viên năm cuối",
        status: "Có gửi riêng",
        tone: "ok",
        reason:
          "Quan tâm gói chụp concept lớp và video highlight kỷ niệm cuối khóa.",
      },
      {
        id: "large-classes",
        name: "Lớp từ 25 bạn trở lên",
        status: "Có gửi riêng",
        tone: "ok",
        reason:
          "Đủ điều kiện hưởng trọn ưu đãi giảm 10% và tặng video highlight 60 giây.",
      },
      {
        id: "parents-teachers",
        name: "Phụ huynh và giáo viên chủ nhiệm",
        status: "Cần hỏi thêm",
        tone: "waiting",
        reason:
          "Cần trình bày rõ mức giá, thời gian đặt cọc và điều kiện để thầy cô, phụ huynh dễ duyệt.",
        expertReply:
          "Hạnh (Quản lý thương hiệu): Gửi bảng thông tin ngắn gọn gồm mức giảm 10%, hạn đặt cọc 21/12/2026 và cách giữ lịch.",
      },
      {
        id: "small-classes",
        name: "Lớp dưới 25 bạn",
        status: "Cần hỏi thêm",
        tone: "waiting",
        reason:
          "Chưa đủ sĩ số tối thiểu 25 bạn của chương trình ưu đãi này.",
        expertReply:
          "Hạnh (Quản lý thương hiệu): Mời lớp nhắn tin để tư vấn gói chụp nhóm nhỏ phù hợp, không tự gán ưu đãi 10%.",
      },
    ],
  },
};

const APPROVAL_DATA: Record<string, DemoApproval> = {
  "ecomdy-demo": {
    workspaceName: "Ecomdy (demo)",
    postTitle: "TikTok giới thiệu Smart+: tự động hóa quảng cáo hiệu suất",
    writerName: "Mai",
    approverName: "Tuấn",
    issueSummary:
      'Câu "Smart+ giúp tăng 52% ROAS và Ecomdy đảm bảo hiệu quả" sai phạm vi số liệu (chỉ áp dụng cho Web Campaigns) và dùng từ cấm "đảm bảo".',
    previews: [
      {
        channelKey: "facebook",
        channelLabel: "Facebook",
        contentWithIssue:
          "🚀 TikTok giới thiệu Smart+: tự động hóa quảng cáo hiệu suất\n\nNgày 07/10/2024, TikTok công bố Smart+, giải pháp tự động hóa quảng cáo hiệu suất ở cả ba khâu: nhắm mục tiêu, đặt giá thầu và nội dung sáng tạo. Smart+ giúp tăng 52% ROAS và Ecomdy đảm bảo hiệu quả cho mọi tài khoản.\n\n👉 Liên hệ đội ngũ Ecomdy để được tư vấn giải pháp phù hợp.\nNguồn: TikTok Newsroom, 07/10/2024.",
        contentFixed:
          "🚀 TikTok giới thiệu Smart+: tự động hóa quảng cáo hiệu suất\n\nNgày 07/10/2024, TikTok công bố Smart+, giải pháp tự động hóa quảng cáo hiệu suất ở cả ba khâu: nhắm mục tiêu, đặt giá thầu và nội dung sáng tạo. Bạn chỉ cần đưa vào tài sản quảng cáo, ngân sách và mục tiêu; Smart+ sẽ tự tạo hoặc chọn mẫu phù hợp và tìm đúng đối tượng.\n\nSmart+ có các loại hình: Web Campaigns, Catalog Ads, App Campaigns và Lead Generation. Với nhà bán trên TikTok Shop, TikTok giới thiệu GMV Max.\n\n👉 Liên hệ đội ngũ Ecomdy để được tư vấn giải pháp phù hợp.\nNguồn: TikTok Newsroom, 07/10/2024.",
      },
      {
        channelKey: "instagram",
        channelLabel: "Instagram",
        contentWithIssue:
          "TikTok ra mắt Smart+ 🚀 Tự động hóa nhắm mục tiêu, giá thầu và nội dung sáng tạo. Ecomdy đảm bảo hiệu quả khi triển khai.\nNguồn: TikTok Newsroom (07/10/2024).\n#TikTokAds #SmartPlus #Ecomdy",
        contentFixed:
          "TikTok ra mắt Smart+ 🚀 Tự động hóa nhắm mục tiêu, giá thầu và nội dung sáng tạo cho quảng cáo hiệu suất. 4 lựa chọn gồm: Web, Catalog, App, Lead Generation. Bán trên TikTok Shop? Xem thêm GMV Max.\nNguồn: TikTok Newsroom (07/10/2024).\n#TikTokAds #SmartPlus #Ecomdy",
      },
      {
        channelKey: "direct",
        channelLabel: "Gửi riêng",
        contentWithIssue:
          "Chào [Tên khách], TikTok vừa ra mắt Smart+ giúp tăng 52% ROAS cho mọi mô hình. Đội ngũ Ecomdy đảm bảo hiệu quả khi bạn bật tính năng mới này.",
        contentFixed:
          "Chào [Tên khách], ngày 07/10/2024 TikTok công bố Smart+. Với người bán có website, Smart+ Web Campaigns hướng tới tăng truy cập và doanh số; nhà quảng cáo tối ưu theo giá trị ghi nhận ROAS cải thiện 52% (dữ liệu nội bộ TikTok Ads Manager, 08–09/2024). Đội ngũ Ecomdy sẽ kiểm tra tài khoản của bạn trước khi hướng dẫn bật.\nNguồn: TikTok Newsroom, 07/10/2024.",
      },
    ],
  },
  "nang-san-truong-studio": {
    workspaceName: "Nắng Sân Trường Studio",
    postTitle: "Giữ nắng sớm — Mở lịch kỷ yếu mùa 2027",
    writerName: "Vy",
    approverName: "Hạnh",
    issueSummary:
      'Câu "NST cam kết ảnh đẹp nhất, rẻ nhất Đà Nẵng và giảm giá cả tháng 12" chứa từ cấm và ghi sai hạn đặt cọc (chỉ từ 08/12 đến 21/12/2026).',
    previews: [
      {
        channelKey: "facebook",
        channelLabel: "Facebook",
        contentWithIssue:
          "Mùa kỷ yếu 2027, NST mở lịch sớm rồi đây ☀️\n\nNST cam kết ảnh đẹp nhất, rẻ nhất Đà Nẵng và giảm giá 10% cả tháng 12 cho các lớp đặt lịch.\n\nNhắn tin cho NST để giữ lịch chụp cho lớp mình nhé 💛\n#NangSanTruongStudio #KyYeuDaNang #KyYeu2027",
        contentFixed:
          "Mùa kỷ yếu 2027, NST mở lịch sớm rồi đây ☀️\n\nLớp mình đặt cọc từ 08/12 đến 21/12/2026 sẽ được giảm 10% gói chụp concept lớp và tặng 1 video highlight 60 giây 📸\n\nƯu đãi áp dụng cho lịch chụp từ 05/01 đến 31/05/2027, lớp từ 25 bạn, không cộng dồn ưu đãi khác.\n\nNhắn tin cho NST tên lớp và ngày dự kiến để giữ lịch chụp cho lớp mình nhé 💛\n#NangSanTruongStudio #KyYeuDaNang #KyYeu2027",
      },
      {
        channelKey: "instagram",
        channelLabel: "Instagram",
        contentWithIssue:
          "Giữ nắng sớm cho mùa kỷ yếu 2027 ☀️\nCam kết ảnh đẹp nhất Đà Nẵng, đặt cọc cả tháng 12 đều được giảm 10% 🎓\n#NangSanTruongStudio #KyYeuDaNang #KyYeu2027",
        contentFixed:
          "Giữ nắng sớm cho mùa kỷ yếu 2027 ☀️\nĐặt cọc 08/12–21/12: giảm 10% gói concept lớp + tặng video highlight 60s 🎓\nInbox NST để giữ lịch nhé 💛\n#NangSanTruongStudio #KyYeuDaNang #KyYeu2027",
      },
      {
        channelKey: "direct",
        channelLabel: "Gửi riêng",
        contentWithIssue:
          "Chào lớp [Tên lớp], NST cam kết gói chụp rẻ nhất Đà Nẵng nếu lớp mình đặt cọc trong tháng 12.",
        contentFixed:
          "Chào [Tên lớp], tụi mình gửi lớp thông tin ưu đãi Giữ nắng sớm mùa kỷ yếu 2027: đặt cọc từ 08/12 đến 21/12/2026 được giảm 10% gói concept lớp và tặng 1 video highlight 60 giây (áp dụng lớp từ 25 bạn, lịch chụp 05/01–31/05/2027). Nhắn tin cho NST để giữ lịch chụp cho lớp mình nhé.",
      },
    ],
  },
};

const SCHEDULE_DATA: Record<string, DemoSchedule> = {
  "ecomdy-demo": {
    workspaceName: "Ecomdy (demo)",
    timezone: "Asia/Ho_Chi_Minh",
    preferredHoursLabel: "09:00 và 19:30 (Thứ Hai – Thứ Sáu)",
    suggestedSlotLabel: "09:00 ngày 09/12/2026",
    monthLabel: "Tháng 12 / 2026",
    daysInMonth: 31,
    firstWeekdayOffset: 1, // 01/12/2026 là Thứ Ba (Thứ Hai = 0)
    posts: [
      {
        id: "ec-1",
        day: 2,
        dateLabel: "02/12/2026",
        timeLabel: "09:00",
        title: "TikTok giới thiệu Smart+: tự động hóa quảng cáo hiệu suất",
        channels: "Facebook, Instagram",
        status: "Đã đăng",
      },
      {
        id: "ec-2",
        day: 8,
        dateLabel: "08/12/2026",
        timeLabel: "09:00",
        title: "Giới thiệu GMV Max cho người bán TikTok Shop",
        channels: "Facebook",
        status: "Chờ duyệt",
        actorName: "Tuấn",
      },
      {
        id: "ec-3",
        day: 10,
        dateLabel: "10/12/2026",
        timeLabel: "19:30",
        title: "Smart+ App Campaigns cho nhà phát hành ứng dụng",
        channels: "Facebook, Instagram",
        status: "Đã lên lịch",
        scheduledAtLabel: "19:30 tối thứ Năm",
      },
      {
        id: "ec-4",
        day: 15,
        dateLabel: "15/12/2026",
        timeLabel: "09:00",
        title: "Giải đáp câu hỏi thường gặp về Smart+ Lead Generation",
        channels: "Instagram",
        status: "Cần sửa",
        actorName: "Tuấn",
      },
    ],
  },
  "nang-san-truong-studio": {
    workspaceName: "Nắng Sân Trường Studio",
    timezone: "Asia/Ho_Chi_Minh",
    preferredHoursLabel: "11:30 và 20:00 (Hằng ngày)",
    suggestedSlotLabel: "11:30 ngày 08/12/2026",
    monthLabel: "Tháng 12 / 2026",
    daysInMonth: 31,
    firstWeekdayOffset: 1,
    posts: [
      {
        id: "nst-1",
        day: 6,
        dateLabel: "06/12/2026",
        timeLabel: "20:00",
        title: "Nhá hàng mùa kỷ yếu 2027 — Giữ nắng sớm",
        channels: "Facebook, Instagram",
        status: "Đã đăng",
      },
      {
        id: "nst-2",
        day: 8,
        dateLabel: "08/12/2026",
        timeLabel: "11:30",
        title: "Mở lịch đặt cọc giảm 10% và tặng video highlight 60 giây",
        channels: "Facebook, Instagram",
        status: "Đã lên lịch",
        scheduledAtLabel: "11:30 trưa thứ Ba",
      },
      {
        id: "nst-3",
        day: 14,
        dateLabel: "14/12/2026",
        timeLabel: "20:00",
        title: "Gợi ý trang phục và concept chụp kỷ yếu ngoài trời",
        channels: "Facebook",
        status: "Chờ duyệt",
        actorName: "Hạnh",
      },
      {
        id: "nst-4",
        day: 19,
        dateLabel: "19/12/2026",
        timeLabel: "11:30",
        title: "Nhắc lớp còn 2 ngày nhận ưu đãi Giữ nắng sớm",
        channels: "Instagram",
        status: "Lỗi – cần xử lý",
      },
    ],
  },
};

const SETTINGS_DATA: Record<string, DemoSettings> = {
  "ecomdy-demo": {
    workspaceName: "Ecomdy (demo)",
    addressing: 'Xưng "Ecomdy", gọi người đọc là "bạn".',
    writingRules: [
      "Giọng văn chuyên nghiệp, rõ ràng, thân thiện; câu ngắn, tối đa 3 emoji mỗi bài.",
      "Khi nói về cập nhật của nền tảng, luôn ghi rõ nguồn và ngày công bố.",
      "Giữ nguyên tên sản phẩm bằng tiếng Anh (Smart+, GMV Max).",
    ],
    forbiddenWords: [
      "đảm bảo",
      "cam kết hiệu quả",
      "100%",
      "tốt nhất thị trường",
      "chắc chắn tăng",
    ],
    defaultCta: "Liên hệ đội ngũ Ecomdy để được tư vấn giải pháp phù hợp.",
    customerGroups: [
      {
        id: "cg-1",
        name: "Người bán có website riêng",
        criteria: "Bán qua website riêng, thường bán xuyên biên giới.",
      },
      {
        id: "cg-2",
        name: "Người bán TikTok Shop",
        criteria: "Bán hàng trực tiếp trên TikTok Shop.",
      },
      {
        id: "cg-3",
        name: "Nhà phát hành game và ứng dụng",
        criteria: "Cần lượt cài đặt và chuyển đổi trong ứng dụng.",
      },
      {
        id: "cg-4",
        name: "Doanh nghiệp dịch vụ",
        criteria: "Làm đẹp, giáo dục, du lịch, bất động sản cần khách hàng tiềm năng.",
      },
      {
        id: "cg-5",
        name: "Agency đối tác",
        criteria: "Chạy quảng cáo TikTok cho khách hàng của chính họ.",
      },
    ],
    channels: [
      {
        id: "fb-ecomdy",
        name: "Facebook Page",
        accountLabel: "Page thử nghiệm Ecomdy (demo)",
        connected: true,
      },
      {
        id: "ig-ecomdy",
        name: "Instagram",
        accountLabel: "Tài khoản thử nghiệm Ecomdy (demo)",
        connected: false,
      },
    ],
    members: [
      {
        id: "m-mai",
        name: "Mai",
        role: "Người viết",
        note: "Soạn nội dung và kiểm tra thông tin nguồn.",
      },
      {
        id: "m-tuan",
        name: "Tuấn",
        role: "Người duyệt",
        note: "Duyệt nội dung công khai và bản gửi riêng trước khi đăng.",
      },
      {
        id: "m-huy",
        name: "Huy",
        role: "Người góp ý chuyên môn",
        note: "Trưởng nhóm hỗ trợ khách hàng game và ứng dụng.",
      },
    ],
  },
  "nang-san-truong-studio": {
    workspaceName: "Nắng Sân Trường Studio",
    addressing:
      'Xưng "NST" hoặc "tụi mình"; gọi người đọc là "các bạn", "lớp mình". Không dùng "quý khách".',
    writingRules: [
      "Ấm áp, hoài niệm nhẹ, vui tươi; nói về khoảnh khắc và kỷ niệm, không khoe thiết bị.",
      "Câu ngắn 8–15 chữ; mở bài bằng 1 câu gợi cảm xúc rồi mới tới thông tin ưu đãi.",
      "Dùng 2–5 emoji phù hợp mỗi bài, không viết hoa cả câu.",
    ],
    forbiddenWords: [
      "đảm bảo",
      "cam kết",
      "100%",
      "rẻ nhất",
      "đẹp nhất",
      "số 1",
      "duy nhất",
      "chắc chắn",
    ],
    defaultCta: "Nhắn tin cho NST để giữ lịch chụp cho lớp mình nhé.",
    customerGroups: [
      {
        id: "nst-cg-1",
        name: "Ban cán sự lớp 12",
        criteria: "Đại diện lớp tìm hiểu gói chụp và chốt lịch với studio.",
      },
      {
        id: "nst-cg-2",
        name: "Sinh viên năm cuối",
        criteria: "Các lớp đại học, cao đẳng đặt chụp tốt nghiệp và concept lớp.",
      },
      {
        id: "nst-cg-3",
        name: "Lớp từ 25 bạn trở lên",
        criteria: "Đủ điều kiện áp dụng ưu đãi giảm 10% và tặng video highlight.",
      },
      {
        id: "nst-cg-4",
        name: "Phụ huynh và giáo viên chủ nhiệm",
        criteria: "Người xem xét mức chi phí, lịch chụp và duyệt kế hoạch lớp.",
      },
      {
        id: "nst-cg-5",
        name: "Lớp dưới 25 bạn",
        criteria: "Nhóm lớp nhỏ cần tư vấn gói chụp phù hợp riêng.",
      },
    ],
    channels: [
      {
        id: "fb-nst",
        name: "Facebook Page",
        accountLabel: "Page thử nghiệm gic2026",
        connected: true,
      },
      {
        id: "ig-nst",
        name: "Instagram",
        accountLabel: "Tài khoản thử nghiệm busibuggers",
        connected: false,
      },
    ],
    members: [
      {
        id: "m-vy",
        name: "Vy",
        role: "Người viết",
        note: "Viết bài giới thiệu ưu đãi và chuẩn bị ảnh đúng tỷ lệ.",
      },
      {
        id: "m-hanh",
        name: "Hạnh",
        role: "Người duyệt",
        note: "Quản lý thương hiệu, kiểm tra giọng văn và duyệt bài trước khi đăng.",
      },
    ],
  },
};

const METRICS_CARDS: readonly DemoMetricCard[] = [
  { id: "reach", label: "Người đã xem", value: "—" },
  { id: "engagement", label: "Lượt tương tác", value: "—" },
  { id: "messages", label: "Tin nhắn và bình luận", value: "—" },
];

function resolveSlug(slug: string): string {
  return isDemoWorkspace(slug) ? slug : DEMO_DEFAULT_WORKSPACE;
}

export function getCreateFlow(slug: string): DemoCreateFlow {
  return CREATE_FLOW_DATA[resolveSlug(slug)];
}

export function getApproval(slug: string): DemoApproval {
  return APPROVAL_DATA[resolveSlug(slug)];
}

export function getSchedule(slug: string): DemoSchedule {
  return SCHEDULE_DATA[resolveSlug(slug)];
}

export function getSettings(slug: string): DemoSettings {
  return SETTINGS_DATA[resolveSlug(slug)];
}

export function getMetrics(slug: string): DemoMetrics {
  const workspace = getDemoWorkspace(slug);
  return {
    workspaceName: workspace.name,
    cards: METRICS_CARDS,
    posts: [],
  };
}
