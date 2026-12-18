// Providers build their own `new Logger(Context)`, and no bootstrap installs a
// logger under test, so Nest would fall back to the console logger and flood
// test output. `false` disables output while leaving Logger.prototype spyable.
import { Logger } from '@nestjs/common';
// `import = require` patches the module object itself; an `import * as`
// namespace would be a copy that other modules never see.
import bufferModule = require('node:buffer');

Logger.overrideLogger(false);

// Fix for Node.js 25+ compatibility with buffer-equal-constant-time and jsonwebtoken
// See: https://github.com/auth0/node-jsonwebtoken/issues/947
// Node removed SlowBuffer, which buffer-equal-constant-time still reads.
type WithSlowBuffer<T> = T & { SlowBuffer?: typeof Buffer };

const buffer = bufferModule as WithSlowBuffer<typeof bufferModule>;
const BufferClass = buffer.Buffer as WithSlowBuffer<typeof Buffer>;

if (!BufferClass.SlowBuffer) {
  BufferClass.SlowBuffer = BufferClass;
}

if (!buffer.SlowBuffer) {
  buffer.SlowBuffer = BufferClass;
}
