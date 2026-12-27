import { many } from './many'
import { beginner3 } from '../src/solve/beginner'
import { cfop } from '../src/solve/cfop'
import { reduceThen } from '../src/solve/big'
many('reduction+beginner', '4', c => reduceThen(c, beginner3), 200)
many('reduction+cfop', '4', c => reduceThen(c, cfop), 200)
