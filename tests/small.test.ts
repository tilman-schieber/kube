import { many } from './many'
import { beginner2, beginner3 } from '../src/solve/beginner'
import { cfop, ortega } from '../src/solve/cfop'
many('beginner', '3', beginner3, 500)
many('beginner', '2', beginner2, 500)
many('cfop', '3', cfop, 300)
many('ortega', '2', ortega, 500)
