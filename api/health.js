
export default function handler(req, res) {
  res.status(200).json({
    status: "ok",
    message: "Pemindai Kripto AI aktif",
    timestamp: new Date().toISOString()
  });
}
