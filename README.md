# MedicVoice Single Folder App

This is a single-folder full-stack project using only JavaScript.

## Features
- Frontend and backend together in one folder
- Node.js + Express backend
- Mobile-friendly animated UI
- One main password login
- Voice assistant support
- Camera scanner preview
- Medicine reminder dashboard

## Default Login Password
`medicvoice123`

You can change it in two ways:
- Edit `MAIN_PASSWORD` in `server.js`
- Or set environment variable `MAIN_PASSWORD`

## Run locally
```bash
npm install
npm start
```

Then open:
```bash
http://localhost:3000
```

## Deploy
You can deploy this whole single folder to:
- Render
- Railway
- Cyclic
- Glitch
- VPS / Node hosting

## Important
This demo stores data in memory. If server restarts, data resets.
For permanent storage, next version can use Firebase, Supabase, or MongoDB.


## Voice assistant commands
- hello / hi
- add dolo at 08:30
- i took dolo
- show medicines
- save guide 9876543210
- what time is it
- open scanner
- close camera
- stop listening
