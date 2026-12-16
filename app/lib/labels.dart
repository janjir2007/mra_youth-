import 'models.dart';

const kindLabels = {'event': 'Арга хэмжээ', 'course': 'Сургалт', 'workshop': 'Практик', 'meeting': 'Оюутны уулзалт'};

String kindLabel(String kind) => kindLabels[kind] ?? 'Арга хэмжээ';

const regStatusLabels = {'pending': 'Хүлээгдэж байна', 'approved': 'Баталгаажсан', 'rejected': 'Татгалзсан'};

String regStatusLabel(String status) => regStatusLabels[status] ?? status;

const memberStatusLabels = {'pending': 'Админ батална', 'approved': 'Батлагдсан', 'rejected': 'Татгалзсан'};

String tierLabel(Tier t) => t.name.toUpperCase();

/// Нийт: "Таны гишүүнчлэл ..." — бүртгүүлэх боломжгүй шалтгаан
String memberBlockedReason(Member m) => m.rejected
    ? 'Таны гишүүнчлэлийн хүсэлтээс татгалзсан тул бүртгүүлэх боломжгүй. Дэлгэрэнгүйг МЗЗХ-ийн админаас лавлана уу.'
    : 'Гишүүнчлэл тань МЗЗХ-ийн админаар батлагдсаны дараа бүртгүүлэх боломжтой.';

const sessionExpiredMessage = 'Нэвтрэлтийн хугацаа дууссан. Дахин нэвтэрнэ үү.';
