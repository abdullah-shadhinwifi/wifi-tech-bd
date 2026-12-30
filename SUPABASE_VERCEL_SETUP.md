# Supabase + Vercel ডিপ্লয়মেন্ট গাইড (ওয়াইফাই টেক বিডি)

এই প্রোজেক্টটি এখন **Supabase (PostgreSQL)** এবং **Vercel** উভয়ের জন্য সম্পূর্ণ রেডি। `SUPABASE_URL` ও `SUPABASE_SERVICE_ROLE_KEY` সেট করা থাকলে এটি সরাসরি Supabase ব্যবহার করবে, আর ফাঁকা থাকলে লোকাল/প্রিভিউতে `data/db.json` ব্যবহার করবে।

---

## ধাপ ১ — Supabase প্রোজেক্ট ও টেবিল তৈরি

1. [supabase.com](https://supabase.com)-এ লগইন করে **New Project** তৈরি করুন।
2. বাম মেনু থেকে **SQL Editor → New Query** ওপেন করুন।
3. প্রোজেক্টের `supabase/schema.sql` ফাইলের পুরো কোড কপি করে পেস্ট করুন এবং **Run** ক্লিক করুন।
4. এরপর আবার **New Query** খুলে `supabase/seed.sql` ফাইলের পুরো কোড পেস্ট করে **Run** ক্লিক করুন।
   - এতে আপনার বর্তমান সব সেটিংস (নতুন হিরো ব্যাকগ্রাউন্ড ছবিসহ), ৬টি ক্যাটাগরি, ১৬টি পণ্য এবং ২টি নমুনা অর্ডার ডেটাবেসে যোগ হয়ে যাবে।

## ধাপ ২ — Supabase API কী সংগ্রহ

1. Supabase ড্যাশবোর্ডে **Project Settings → API** যান।
2. নিচের দুটি মান কপি করে নিরাপদ জায়গায় রাখুন:
   - **`Project URL`** → `SUPABASE_URL`
   - **`service_role` secret key** → `SUPABASE_SERVICE_ROLE_KEY`
   - *(নিরাপত্তার জন্য `service_role` কী কখনো ব্রাউজার বা GitHub-এ দেবেন না, শুধু Vercel Environment Variables-এ বসাবেন।)*

## ধাপ ৩ — GitHub-এ কোড পুশ করা

1. প্রোজেক্টটি আপনার একটি GitHub রিপোজিটরিতে পুশ করুন।

## ধাপ ৪ — Vercel-এ ডিপ্লয় ও Environment Variables সেট করা

1. [vercel.com](https://vercel.com)-এ লগইন করে **Add New → Project** থেকে আপনার GitHub রিপোজিটরি সিলেক্ট করুন।
2. Build সেটিংস `vercel.json` থেকে অটোমেটিক নেওয়া হবে:
   - **Build Command:** `vite build`
   - **Output Directory:** `dist`
3. **Environment Variables** সেকশনে নিচের ভেরিয়েবলগুলো যোগ করুন:
   - `SUPABASE_URL` = আপনার Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = আপনার Supabase `service_role` key
   - `ADMIN_PASSCODE` = *(ঐচ্ছিক, কিন্তু রেকমেন্ডেড)* আপনার পছন্দের একটি শক্তিশালী অ্যাডমিন পাসওয়ার্ড
4. **Deploy** বাটনে ক্লিক করুন।

## ধাপ ৫ — লাইভ সাইট চেক করা

1. স্টোরফ্রন্ট খুলে দেখুন: `https://আপনার-প্রোজেক্ট.vercel.app/`
2. হেলথ ও ডেটাবেস মোড চেক করুন: `https://আপনার-প্রোজেক্ট.vercel.app/api/health`
   - এখানে `"storage":"supabase"` দেখা গেলে বুঝবেন Supabase সফলভাবে কানেক্ট হয়েছে।
3. অ্যাডমিন প্যানেলে ঢুকুন: `https://আপনার-প্রোজেক্ট.vercel.app/admin`
   - `ADMIN_PASSCODE` সেট না করলে প্রথমবার ঢুকে আপনার ইউজারনেম ও পাসওয়ার্ড সেটআপ করে নিতে পারবেন (যা Supabase-এ সিকিউরলি হ্যাশ করে সেভ থাকবে)।
   - অ্যাডমিন সেশনও Supabase টেবিলে (`admin_sessions`) সেভ থাকে, তাই পেজ রিফ্রেশ বা সার্ভারলেস রিস্টার্টে লগআউট হবে না।
