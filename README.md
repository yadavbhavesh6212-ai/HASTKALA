# HASTKALA

An India-wide handmade handicrafts marketplace starter built with Next.js, React, TypeScript and Tailwind CSS.

## Requirements
- Node.js 20.9 or newer (LTS recommended)
- npm
- Visual Studio Code

## Windows setup
1. Extract `HASTKALA.zip` to a folder you can easily find, such as `C:\Projects\HASTKALA`.
2. Open Visual Studio Code.
3. Choose **File → Open Folder** and select the extracted `HASTKALA` folder.
4. Open **Terminal → New Terminal**.
5. Check Node and npm:
   ```powershell
   node -v
   npm -v
   ```
6. Install dependencies:
   ```powershell
   npm install
   ```
7. Start the development server:
   ```powershell
   npm run dev
   ```
8. Open http://localhost:3000 in your browser.

Stop the server with `Ctrl + C` in the terminal.

## Useful commands
```powershell
npm run dev
npm run build
npm run start
```

## Project structure
```text
HASTKALA/
├── app/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── public/
│   └── favicon.svg
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
└── tsconfig.json
```

## Current scope
This is the clean first foundation: responsive marketplace landing page, sample categories and products, and a working search field. Product data, authentication, seller dashboards, payments, order management, inventory, translations and backend services will be added in later steps.

Do not add real payment credentials or private API keys to source files.
