
export default function handler(req, res) {
  res.status(200).json({
    status: "ok",
    ok:true,
    message: "Pemindai Kripto AI aktif",
    timestamp: new Date().toISOString()
  });
}
