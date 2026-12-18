import { gql } from "@apollo/client";

// login, setupAdmin, staffRefreshSession and logout are called only by the CMS server
// (apps/cms/app/api/session): their tokens never reach the page.

export const HAS_ADMIN = gql`
  query HasAdmin {
    hasAdmin
  }
`;

export const ME = gql`
  query Me {
    me {
      id
      firstName
      lastName
      email
      username
      role {
        id
        name
        label
        isAdmin
      }
    }
  }
`;
