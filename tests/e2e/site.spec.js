import { expect, test } from '@playwright/test';

const routes = [
	{ path: '/', heading: 'Jinya Project', title: 'Jinya Project' },
	{ path: '/about', heading: 'About', title: 'Jinya Project – About' },
	{ path: '/stories', heading: 'Stories', title: 'Jinya Project – Stories' },
	{ path: '/jinya-cms', heading: 'Jinya CMS', title: 'Jinya Project – Jinya CMS' },
	{ path: '/jinya-fonts', heading: 'Jinya Fonts', title: 'Jinya Project – Jinya Fonts' },
	{ path: '/contact', heading: 'Contact us', title: 'Jinya Project – Contact us' },
	{ path: '/data-protection', heading: 'Privacy Policy', title: 'Jinya Project – Privacy Policy' },
	{ path: '/legal-notice', heading: 'Imprint', title: 'Jinya Project – Imprint' }
];

const navigationLinks = [
	{ name: 'Jinya Project', path: '/' },
	{ name: 'About', path: '/about' },
	{ name: 'Stories', path: '/stories' },
	{ name: 'Jinya CMS', path: '/jinya-cms' },
	{ name: 'Jinya Fonts', path: '/jinya-fonts' },
	{ name: 'Contact', path: '/contact' }
];

const mobileNavigationLinks = [{ name: 'Startpage', path: '/' }, ...navigationLinks.slice(1)];

const commonViewports = [
	{ name: 'small phone', width: 360, height: 800 },
	{ name: 'phone', width: 390, height: 844 },
	{ name: 'tablet portrait', width: 768, height: 1024 },
	{ name: 'tablet landscape', width: 1024, height: 768 },
	{ name: 'mobile breakpoint', width: 1280, height: 800 },
	{ name: 'desktop breakpoint', width: 1281, height: 800 },
	{ name: 'laptop', width: 1366, height: 768 },
	{ name: 'desktop', width: 1920, height: 1080 }
];

test.describe('site pages', () => {
	for (const route of routes) {
		test(`${route.path} renders its page content and images`, async ({ page }) => {
			await page.setViewportSize({ width: 1440, height: 900 });
			const pageErrors = [];
			page.on('pageerror', (error) => pageErrors.push(error.message));
			const response = await page.goto(route.path);

			expect(response?.status()).toBe(200);
			await expect(page.getByRole('heading', { level: 1, name: route.heading })).toBeVisible();
			await expect(page).toHaveTitle(route.title);

			const brokenImages = await page
				.locator('img')
				.evaluateAll((images) => images.filter((image) => !image.complete || image.naturalWidth === 0).map((image) => image.src));
			expect(brokenImages, `broken images on ${route.path}`).toEqual([]);
			expect(pageErrors).toEqual([]);
		});
	}

	test('unknown routes show the not-found page', async ({ page }) => {
		const response = await page.goto('/this-page-does-not-exist');

		expect(response?.status()).toBe(404);
		await expect(page.getByRole('heading', { level: 1, name: '404 – Page not found' })).toBeVisible();
		await expect(page.getByText("The requested page doesn't exist.")).toBeVisible();
	});
});

test.describe('navigation', () => {
	test('desktop navigation opens each internal page', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/');

		const desktopNavigation = page.locator('.jinya-nav--desktop');
		await expect(desktopNavigation).toBeVisible();
		await expect(page.locator('.jinya-nav__bar--mobile')).toBeHidden();

		for (const link of navigationLinks) {
			await desktopNavigation.getByRole('link', { name: link.name, exact: true }).click();
			await expect(page).toHaveURL(new RegExp(`${link.path.replaceAll('/', '\\/')}/?$`));
		}

		await expect(desktopNavigation.getByRole('link', { name: 'Jinya Plan', exact: true })).toHaveAttribute('href', 'https://plan.jinya.de');
		await expect(desktopNavigation.locator('a[href="https://github.com/Jinya-CMS"]')).toHaveAttribute('target', '_blank');
	});

	test('mobile navigation opens and closes while navigating', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		const runtimeErrors = [];
		page.on('pageerror', (error) => runtimeErrors.push(error.message));
		page.on('console', (message) => {
			if (message.type() === 'error') runtimeErrors.push(message.text());
		});
		await page.goto('/');
		await page.waitForLoadState('networkidle');

		const mobileNavigation = page.locator('.jinya-nav--mobile');
		const toggle = page.locator('.jinya-hamburger');
		await expect(page.locator('.jinya-nav--desktop')).toBeHidden();
		await expect(page.locator('.jinya-nav__bar--mobile')).toBeVisible();
		await expect(mobileNavigation).toBeHidden();
		await expect(toggle).toHaveAttribute('aria-controls', 'mobile-navigation');
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');

		const hamburgerLines = await toggle.evaluate((button) =>
			['::before', '::after'].map((pseudoElement) => {
				const styles = getComputedStyle(button, pseudoElement);
				return {
					content: styles.content,
					width: Number.parseFloat(styles.width),
					height: Number.parseFloat(styles.height),
					backgroundColor: styles.backgroundColor
				};
			})
		);
		expect(hamburgerLines).toHaveLength(2);
		for (const line of hamburgerLines) {
			expect(line.content).not.toBe('none');
			expect(line.width).toBeGreaterThan(0);
			expect(line.height).toBeGreaterThan(0);
			expect(line.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
		}

		for (const link of mobileNavigationLinks) {
			await toggle.click();
			await expect(toggle).toHaveAttribute('aria-expanded', 'true');
			await expect(mobileNavigation).toBeVisible();
			await mobileNavigation.getByRole('link', { name: link.name, exact: true }).click();
			await expect(page).toHaveURL(new RegExp(`${link.path.replaceAll('/', '\\/')}/?$`));
			await expect(mobileNavigation).toBeHidden();
			await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		}
		expect(runtimeErrors).toEqual([]);
	});

	test('footer links navigate to privacy and legal pages', async ({ page }) => {
		await page.goto('/');

		await page.getByRole('link', { name: 'Data Protection', exact: true }).click();
		await expect(page).toHaveURL(/\/data-protection\/?$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();

		await page.getByRole('link', { name: 'Legal notice', exact: true }).click();
		await expect(page).toHaveURL(/\/legal-notice\/?$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Imprint' })).toBeVisible();
	});
});

test.describe('icons and contact form', () => {
	test('all favicon assets decode and the desktop GitHub icon is visible', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/');

		const iconUrls = await page
			.locator('head link[rel="icon"], head link[rel="apple-touch-icon"], head link[rel="mask-icon"]')
			.evaluateAll((links) => links.map((link) => link.href));
		expect(iconUrls).toHaveLength(5);

		for (const iconUrl of iconUrls) {
			const response = await page.request.get(iconUrl);
			expect(response.ok(), `icon request failed: ${iconUrl}`).toBeTruthy();
			expect((await response.body()).byteLength, `empty icon asset: ${iconUrl}`).toBeGreaterThan(0);
		}

		const decodedIcons = await page.evaluate(
			(urls) =>
				Promise.all(
					urls.map(
						(url) =>
							new Promise((resolve) => {
								const image = new Image();
								image.onload = () => resolve({ url, width: image.naturalWidth, height: image.naturalHeight });
								image.onerror = () => resolve({ url, width: 0, height: 0 });
								image.src = url;
							})
					)
				),
			iconUrls
		);
		for (const icon of decodedIcons) {
			expect(icon.width, `icon did not decode: ${icon.url}`).toBeGreaterThan(0);
			expect(icon.height, `icon did not decode: ${icon.url}`).toBeGreaterThan(0);
		}

		const githubLink = page.getByRole('link', { name: 'Jinya on GitHub' });
		const githubIcon = githubLink.locator('svg');
		await expect(githubLink).toBeVisible();
		await expect(githubIcon).toBeVisible();
		const bounds = await githubIcon.evaluate((svg) => {
			const elementBounds = svg.getBoundingClientRect();
			const drawingBounds = svg.getBBox();
			return {
				width: elementBounds.width,
				height: elementBounds.height,
				drawingWidth: drawingBounds.width,
				drawingHeight: drawingBounds.height
			};
		});
		expect(bounds.width).toBeGreaterThan(0);
		expect(bounds.height).toBeGreaterThan(0);
		expect(bounds.drawingWidth).toBeGreaterThan(0);
		expect(bounds.drawingHeight).toBeGreaterThan(0);
	});

	test('contact form displays required fields and native validation', async ({ page }) => {
		await page.goto('/contact');

		const form = page.locator('form');
		await expect(form).toBeVisible();
		await expect(page.locator('#name')).toHaveAttribute('required', '');
		await expect(page.locator('#email')).toHaveAttribute('type', 'email');
		await expect(page.locator('#email')).toHaveAttribute('required', '');
		await expect(page.locator('#concern')).toHaveAttribute('required', '');
		await expect(page.locator('#message')).toHaveAttribute('required', '');
		await expect(page.locator('#accept')).toHaveAttribute('required', '');
		expect(await form.evaluate((element) => element.checkValidity())).toBe(false);
	});
});

test.describe('responsive layouts', () => {
	for (const viewport of commonViewports) {
		test(`${viewport.name} viewport (${viewport.width}x${viewport.height})`, async ({ page }) => {
			await page.setViewportSize({ width: viewport.width, height: viewport.height });
			const pageErrors = [];
			page.on('pageerror', (error) => pageErrors.push(error.message));

			for (const route of routes) {
				const response = await page.goto(route.path);
				expect(response?.status(), `unexpected response for ${route.path}`).toBe(200);
				await expect(page.locator('h1')).toHaveCount(1);
				await expect(page.locator('main')).toBeVisible();
				await expect(page).toHaveTitle(route.title);
				await expect(page.locator('header')).toBeVisible();
				await expect(page.locator('footer')).toBeVisible();

				if (viewport.width > 1280) {
					await expect(page.locator('.jinya-nav--desktop')).toBeVisible();
					await expect(page.locator('.jinya-nav__bar--mobile')).toBeHidden();
				} else {
					await expect(page.locator('.jinya-nav--desktop')).toBeHidden();
					await expect(page.locator('.jinya-nav__bar--mobile')).toBeVisible();
				}

				const brokenImages = await page
					.locator('img')
					.evaluateAll((images) => images.filter((image) => !image.complete || image.naturalWidth === 0).map((image) => image.src));
				expect(brokenImages, `broken images on ${route.path}`).toEqual([]);

				const dimensions = await page.evaluate(() => ({
					clientWidth: document.documentElement.clientWidth,
					scrollWidth: document.documentElement.scrollWidth
				}));
				expect(dimensions.scrollWidth, `horizontal overflow on ${route.path}`).toBeLessThanOrEqual(dimensions.clientWidth);
			}

			expect(pageErrors, `${viewport.name} viewport browser errors`).toEqual([]);
		});
	}
});
