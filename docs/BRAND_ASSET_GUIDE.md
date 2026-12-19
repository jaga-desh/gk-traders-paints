# Brand showcase and asset guide

The product experience lists Asian Paints, Berger Paints, Nerolac, Indigo Paints, Birla White and Dr. Fixit as brand discovery filters. Existing legacy brand identifiers are retained when display names are normalized. Decorative card colours are site artwork only and do not claim to reproduce official brand identity.

Brand descriptions and logos appear only when approved values exist in the database. The showcase displays verified published product counts and categories only when the API can return them. It makes no dealer authorization, partnership, certification or brand-history claims.

Supply a client-approved logo with its usage rights, file source and alt text. Brand image assets should be transparent SVG or optimized WebP, respect official clear space, and must not be recoloured or distorted. Store the approved path in `brands.approved_logo_path`; public delivery accepts UUID WebP media. Keep original files and written approval with the client asset archive.

Migration 003 adds nullable public description and approved logo path fields. It does not add or alter brand records. Brand names in reference navigation do not imply that products are currently stocked.
