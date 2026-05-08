# Sajanpur Toll POS - Vercel Deployment Plan

Deploying this project to Vercel is straightforward because your backend is already structured using the `api/` directory, which Vercel automatically treats as Serverless Functions.

However, because Vercel is a serverless environment, local file storage is ephemeral (temporary). **You must use Turso as your production database.**

## Phase 1: Prepare the Project

### 1. Add a Vercel Configuration File (Optional but Recommended)
To ensure Vercel cleanly serves your `public` directory as the root of your website while keeping the `/api` routes functional, create a `vercel.json` file in your project root:

```json
{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "/api/$1" },
    { "source": "/(.*)", "destination": "/public/$1" }
  ]
}
```

### 2. Push to GitHub
Vercel works best when connected to a Git repository.
1. Initialize Git if you haven't already: `git init`
2. Create a `.gitignore` file and add `node_modules` and `data/` to it.
3. Commit your code: `git add .` and `git commit -m "Prepare for Vercel deployment"`
4. Push the repository to GitHub.

## Phase 2: Setup Turso (Production Database)

1. Log into your Turso account.
2. Create a new database for your production environment:
   `turso db create sajanpur-toll-prod`
3. Get your Database URL:
   `turso db show sajanpur-toll-prod --url`
4. Generate an Auth Token:
   `turso db tokens create sajanpur-toll-prod`
5. Save both of these credentials; you will need them in the next step.

## Phase 3: Deploy on Vercel

1. Log into Vercel and click **Add New Project**.
2. Import your GitHub repository.
3. In the **Configure Project** section, leave the Framework Preset as `Other`.
4. **Crucial Step:** Open the **Environment Variables** dropdown and add the following keys:
   * `toll_TURSO_DATABASE_URL`: (Paste your Turso URL here, e.g., `libsql://...`)
   * `toll_TURSO_AUTH_TOKEN`: (Paste your Turso Auth Token here)
5. Click **Deploy**.

## Phase 4: Initialize the Production Database

Once Vercel finishes deploying, your app is live but your production Turso database is empty and has no tables. 

1. Copy your new Vercel production URL (e.g., `https://sajanpur-toll.vercel.app`).
2. In your browser, navigate to your initialization endpoint:
   `https://sajanpur-toll.vercel.app/api/init`
3. You should see a response saying `{"ok":true}`. This confirms that your `toll_collection` tables have been successfully created in Turso.

## Phase 5: Test the Live App

1. Go to your base URL (`https://sajanpur-toll.vercel.app`).
2. Log in using your admin credentials.
3. Create a test toll record.
4. Check the daily reports to ensure the data was successfully saved and retrieved from your Turso database.