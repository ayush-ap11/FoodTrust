import Svg, {Circle,Path, Rect,Ellipse} from 'react-native-svg';
export default function Shop(){
 return <Svg width="100%" height={142} viewBox="0 0 340 146" accessible={false}>
  <Circle cx="170" cy="95" r="89" fill="#C6EACF"/>
  <Path d="M0 135Q56 51 148 119Q280 43 340 134V146H0Z" fill="#AEDBBE"/>
  <Ellipse cx="170" cy="134" rx="105" ry="6" fill="#8BC5A4"/>
  <Rect x="104" y="41" width="132" height="92" rx="5" fill="white" stroke="#174E39" strokeWidth="3"/>
  <Rect x="117" y="74" width="65" height="40" rx="3" fill="#CDEDD7"/>
  <Rect x="192" y="73" width="31" height="59" rx="3" fill="#175940"/>
  <Circle cx="199" cy="104" r="2" fill="white"/>
  <Path d="M126 104Q144 77 164 104Z M142 91v-4h5v4 M116 106h67v6h-67Z" fill="#175940"/>
  {[0,1,2,3,4,5,6].map(i=><Path key={i} d={`M${107+18*i} 32h18L${115+22*i} 53v3a11 11 0 0 1-22 0v-3Z`} fill={i%2?'#FBFFFA':'#146246'}/>)}
  <Path d="M93 53h154M66 133V108Q43 82 66 76Q89 82 66 108M273 133V99Q249 69 273 59Q297 69 273 99" stroke="#216248" strokeWidth="3" fill="#70B98B"/>
  <Path d="M251 25l4 8 8 4-8 4-4 8-4-8-8-4 8-4Z M77 37l3 6 6 3-6 3-3 6-3-6-6-3 6-3Z" fill="#478E60"/>
 </Svg>
}
