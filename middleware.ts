import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

function unauthorizedResponse() {
  return new NextResponse('Authentication required', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="AP Predictor Admin"',
    },
  });
}

function isAuthorized(request: NextRequest) {
  const adminUser = process.env.ADMIN_BASIC_USER;
  const adminPass = process.env.ADMIN_BASIC_PASS;

  if (!adminUser || !adminPass) {
    return process.env.NODE_ENV !== 'production';
  }

  const authorization = request.headers.get('authorization');

  if (!authorization?.startsWith('Basic ')) {
    return false;
  }

  try {
    const decoded = atob(authorization.slice(6));
    return decoded === `${adminUser}:${adminPass}`;
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  if (isAuthorized(request)) {
    return NextResponse.next();
  }

  return unauthorizedResponse();
}

export const config = {
  matcher: ['/admin/dashboard/:path*', '/api/admin/:path*'],
};
