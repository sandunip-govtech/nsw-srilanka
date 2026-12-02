// Runtime config for the DEA officer portal: the trader-app in agency mode, served by
// the dea-portal service in compose.yml. See configs/agency/dea/README.md.
// The IdP side (resource server, DEA Officer role, this client) is idp/bootstrap/20-agency-dea.yaml.
window.__APP_CONFIG__ = {
  API_BASE_URL: 'http://localhost:8085',
  IDP_BASE_URL: 'http://localhost:8090',
  IDP_CLIENT_ID: 'OGA_PORTAL_APP_DEA',
  IDP_EXTRA_QUERY_PARAMS: 'resource=https://api.dea.nsw-agency.local',
  APP_URL: 'http://localhost:5178',
  IDP_SCOPES:
    'openid,profile,email,group,role,ou,consignment:read,task:read,task:write,storage:read,storage:write,profile:read,consignment:adminread,consignment:adminwrite',
  // The ID-token claim holding the officer's roles, which the user menu reads.
  IDP_ROLE_CLAIM_NAME: 'roles',
  // The roles the user menu lists, with a title and description for each. Any other role
  // in the claim, such as one for another portal on the same IdP, is left out.
  IDP_ROLE_LABELS: JSON.stringify({
    'DEA Officer': {
      title: 'DEA Officer',
      description: 'Reviews and completes the tasks the DEA receives from the National Single Window.',
    },
    'DEA Admin': {
      title: 'DEA Admin',
      description: 'Views any case and its workflows, and resolves or force-parks their nodes.',
    },
  }),
  SHOW_AUTOFILL_BUTTON: 'false',
  APP_MODE: 'agency',
}
