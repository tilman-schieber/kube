import { many } from './many'
import { beginner3 } from '../src/solve/beginner'
import { cfop } from '../src/solve/cfop'
import { reduceThen } from '../src/solve/big'
many('reduction+beginner', '5', c => reduceThen(c, beginner3), 150)
many('reduction+cfop', '5', c => reduceThen(c, cfop), 150)
