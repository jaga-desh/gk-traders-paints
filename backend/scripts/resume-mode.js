export function resolveResumeMode(args) {
  const preflightOnly = args.includes('--preflight-only')
  const executeApproved = args.includes('--execute-approved')
  if (preflightOnly && executeApproved) throw new Error('Choose either preflight-only or approved execution mode.')
  return {
    mode: preflightOnly ? 'preflight-only' : executeApproved ? 'execute-approved' : 'local-backup-check',
    requiresConnection: preflightOnly || executeApproved,
    importsRows: executeApproved,
  }
}
