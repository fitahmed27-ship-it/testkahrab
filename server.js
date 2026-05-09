const fs = require("fs");
const path = require("path");
const express = require("express");

const siteDataEn = require("./website_data/website_data.json");
const siteDataAr = require("./website_data/website_data_ar.json");

function getSiteData(req) {
	return req.query.lang === "ar" ? siteDataAr : siteDataEn;
}
function getLang(req) {
	return req.query.lang === "ar" ? "ar" : "en";
}

const CERT_DIR = path.join(
	__dirname,
	"public",
	"assets",
	"website_images",
	"cert"
);
const SERVICE_THUMB_DIR = path.join(
	__dirname,
	"public",
	"assets",
	"website_images",
	"thumbnails"
);
const CERT_IMAGE_EXT = new Set([
	".jpg",
	".jpeg",
	".png",
	".webp",
	".gif",
	".svg",
]);

function normalizeLabel(value) {
	return String(value || "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "");
}

function listCertificateImages() {
	try {
		return fs
			.readdirSync(CERT_DIR)
			.filter((name) => CERT_IMAGE_EXT.has(path.extname(name).toLowerCase()))
			.sort((a, b) =>
				a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
			)
			.map((name) => `/assets/website_images/cert/${encodeURIComponent(name)}`);
	} catch {
		return [];
	}
}

function listServiceThumbnails() {
	try {
		return fs
			.readdirSync(SERVICE_THUMB_DIR)
			.filter((name) => CERT_IMAGE_EXT.has(path.extname(name).toLowerCase()))
			.sort((a, b) =>
				a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
			)
			.reduce((acc, name) => {
				const stem = path.parse(name).name;
				acc[normalizeLabel(stem)] =
					`/assets/website_images/thumbnails/${encodeURIComponent(name)}`;
				return acc;
			}, {});
	} catch {
		return {};
	}
}

[siteDataEn, siteDataAr].forEach((siteData) => {
	if (siteData.company && !siteData.company.logo_url) {
		siteData.company.logo_url = "/assets/website_images/logo.png";
	}
	if (siteData.hero && !siteData.hero.cover_image) {
		siteData.hero.cover_image =
			"/assets/website_images/photo-1600880292203-757bb62b4baf.jpg";
	}
	if (siteData.hero && !siteData.hero.cover_image_secondary) {
		siteData.hero.cover_image_secondary = siteData.company.logo_url;
	}
});

const app = express();
const router = express.Router();
const PORT = process.env.PORT || 3000;

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static("public"));

router.get("/", (req, res) => {
	const lang = getLang(req);
	const siteData = getSiteData(req);
	const serviceThumbMap = listServiceThumbnails();
	const thumbKeys = Object.keys(serviceThumbMap);
	const serviceThumbnails = (siteData.services || []).map((svc) => {
		const key = normalizeLabel(svc && svc.name);
		if (serviceThumbMap[key]) {
			return serviceThumbMap[key];
		}
		const fuzzyKey = thumbKeys.find((candidate) =>
			candidate.includes(key) || key.includes(candidate)
		);
		return fuzzyKey ? serviceThumbMap[fuzzyKey] : null;
	});
	res.render("index", { site: siteData, serviceThumbnails, lang });
});

router.get("/certificates", (req, res) => {
	const lang = getLang(req);
	const siteData = getSiteData(req);
	const company = siteData.company && siteData.company.name ? siteData.company.name : "Kahrab Tabreed";
	res.render("certificates", {
		site: siteData,
		certificateImages: listCertificateImages(),
		pageTitle: lang === "ar" ? `${company} | الشهادات والاعتمادات` : `${company} | Certificates & accreditations`,
		pageDescription:
			siteData.certificates_page && siteData.certificates_page.intro
				? siteData.certificates_page.intro
				: siteData.meta.description,
		lang,
	});
});

router.get("/careers", (req, res) => {
	const lang = getLang(req);
	const siteData = getSiteData(req);
	const company =
		siteData.company && siteData.company.name
			? siteData.company.name
			: "Kahrab Tabreed";
	res.render("careers", {
		site: siteData,
		pageTitle: lang === "ar" ? `${company} | الوظائف` : `${company} | Careers`,
		pageDescription: lang === "ar"
			? `انضم إلى فريق ${company}. استكشف فرص العمل في الهندسة الكهربائية والتكييف ومحطات الطاقة وأكثر في جميع أنحاء العراق.`
			: `Join the ${company} team. Explore career opportunities in electrical engineering, HVAC, power plant services, and more across Iraq.`,
		lang,
	});
});

app.use("/", router);
app.use("/.netlify/functions/api", router);

if (require.main === module) {
	app.listen(PORT, () => {
		console.log(`Server running at http://localhost:${PORT}`);
	});
}

module.exports = app;
