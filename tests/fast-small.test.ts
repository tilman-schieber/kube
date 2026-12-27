import { many } from './many'
import { fast2, fastPyra } from '../src/solve/fast'
import { pyraBeginner } from '../src/solve/pyra'
many('fast', '2', fast2, 60)
many('beginner', 'pyra', pyraBeginner, 300)
many('fast', 'pyra', fastPyra, 60)
