const express = require('express');
const puppeteer = require('puppeteer');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Route de test
app.get('/', (req, res) => {
    res.json({
        status: 'online',
        service: 'SumUp Login Verifier',
        version: '1.0.0',
        endpoints: ['/verify']
    });
});

// Route de vérification
app.post('/verify', async (req, res) => {
    const { email, password } = req.body;
    
    if (!email || !password) {
        return res.status(400).json({
            valid: false,
            error: 'Missing email or password'
        });
    }
    
    console.log(`[${new Date().toISOString()}] Verifying login for: ${email}`);
    
    let browser;
    try {
        browser = await puppeteer.launch({
            headless: true,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-gpu',
                '--disable-software-rasterizer',
                '--disable-extensions'
            ]
        });
        
        const page = await browser.newPage();
        
        // Aller sur la page de login
        await page.goto('https://auth.sumup.com/flows/login?client_id=dashboard&locale=en-gb&login_challenge=27f27457ddaa48bf9140f1fa74a52669&redirect_url=/login', {
            waitUntil: 'networkidle2',
            timeout: 30000
        });
        
        // Attendre le formulaire
        await page.waitForSelector('input[name="username"]', { timeout: 10000 });
        
        // Remplir le formulaire
        await page.type('input[name="username"]', email);
        await page.type('input[name="password"]', password);
        
        // Cliquer et attendre la navigation
        await Promise.all([
            page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 }),
            page.click('button[type="submit"]')
        ]);
        
        // Attendre un peu
        await page.waitForTimeout(2000);
        
        const currentUrl = page.url();
        
        // Vérifier si on est sur une page d'authentification
        const isValid = currentUrl.includes('/authentication');
        
        await browser.close();
        
        console.log(`[${new Date().toISOString()}] Result: ${isValid ? 'VALID' : 'INVALID'} - URL: ${currentUrl}`);
        
        res.json({
            valid: isValid,
            url: currentUrl,
            timestamp: Date.now()
        });
        
    } catch (error) {
        console.error(`[${new Date().toISOString()}] Error:`, error.message);
        
        if (browser) {
            await browser.close();
        }
        
        res.status(500).json({
            valid: false,
            error: error.message,
            timestamp: Date.now()
        });
    }
});

// Démarrer le serveur
app.listen(PORT, () => {
    console.log(`🚀 API running on port ${PORT}`);
    console.log(`📍 Endpoint: POST /verify`);
});
