'use background';
/// <reference types="firefox-webext-browser"/>
import OnRequestDetails = browser.proxy._OnRequestDetails;

const knownDohHosts = new Set([
	'mozilla.cloudflare-dns.com',
	'cloudflare-dns.com',
	'firefox.dns.nextdns.io',
	'dns.nextdns.io',
	'dns.quad9.net',
	'dns9.quad9.net',
	'dns.google',
	'dns.adguard-dns.com',
	'dns.mullvad.net',
	'freedns.controld.com',
]);

const isDnsOverHttpsUrl = (url: string): boolean => {
	try {
		const {hostname, pathname, searchParams} = new URL(url);

		// GET lookups carry the query in the dns parameter (RFC 8484),
		// POST lookups use /dns-query or a known Firefox TRR provider host
		// (e.g. Firefox's built-in NextDNS endpoint doesn't end in /dns-query).
		return (
			searchParams.has('dns') ||
			pathname.endsWith('/dns-query') ||
			knownDohHosts.has(hostname) ||
			hostname.endsWith('.dns.nextdns.io') ||
			hostname.endsWith('.dns.controld.com')
		);
	} catch {
		return false;
	}
};

/**
 * True for DNS over HTTPS lookups made by Firefox itself (TRR).
 *
 * The URL can be requested by any page, only the absence of tab and origin,
 * which pages and extensions cannot fake, proves the browser made it.
 * Headers cannot help: Firefox adds the DNS ones after proxy resolution.
 */
export const isBrowserDnsOverHttpsRequest = (
	requestInfo: OnRequestDetails,
): boolean =>
	requestInfo.tabId === -1 &&
	!requestInfo.originUrl &&
	!requestInfo.documentUrl &&
	isDnsOverHttpsUrl(requestInfo.url);
