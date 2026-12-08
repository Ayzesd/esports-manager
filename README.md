# ESPORTS MANAGER

Kulüp oyuncularını, takımlarını, oyunlarını ve turnuvalarını yöneten espor kulübü paneli.

Oyuncu profillerinde isteğe bağlı öğrenci numarası bulunur. Toplu içe aktarma, yeni 8 sütunlu ve eski 7 sütunlu Google Forms tablolarını destekler.

## Başlangıç

Gereksinimler: Node.js ve npm.

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Supabase kullanmadan da uygulama yerel `/api/db` depolamasıyla çalışır. Bulut kimlik doğrulaması ve kulüp çalışma alanları için `.env.local` dosyasına Supabase Project URL ve publishable/anon anahtarını girin:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

Ardından `supabase/schema.sql` içeriğini Supabase SQL Editor'da bir kez çalıştırın. Bu şema kullanıcı başına çalışma alanı oluşturur ve Row Level Security ile verileri izole eder. `service_role` anahtarını istemci ortam değişkenlerine veya kaynak koda kesinlikle eklemeyin.

## Komutlar

```powershell
npm run dev
npm run build
npm test
```

## Yerel veri ve gizlilik

Yerel veritabanı `data/` altında tutulur; bu klasör, `.env` dosyaları, bağımlılıklar ve derleme çıktıları Git dışında bırakılır. Kişisel Supabase ayarlarınızı `.env.local` içinde saklayın; `.env.example` yalnızca değişken adlarını içerir.
